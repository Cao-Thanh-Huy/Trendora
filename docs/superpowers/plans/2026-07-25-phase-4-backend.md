# Phase 4 Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the Feature Selector and HPO (Optuna) backend, saving dynamic feature sets to a database and updating endpoints/DataHub to use them.

**Architecture:** We will introduce a `feature_sets` table in `registry.db` to replace the JSON file storage. The Optuna optimizer will run 3 trials using a LightGBM proxy model for Sharpe ratio, select the best feature set, and save it to the DB. The DataHub will pull the active feature set dynamically from the DB to compute `features_m1`. The FastAPI endpoints will reflect these DB-based operations and use APScheduler for async jobs.

**Tech Stack:** DuckDB, SQLite, FastAPI, APScheduler, Optuna, LightGBM, Pydantic.

## Global Constraints
- `registry.db` writes must use `FileLock("registry.db.lock", timeout=30)` and `get_sqlite_conn()` (which has WAL).
- `FeatureSetDef` must use `extra="forbid"`.
- Do not use mock data. 
- All endpoints reading DB should use short-lived connections.

---

### Task 1: Update Storage Schema

**Files:**
- Modify: `core_engine/storage/init_all_storage.py`

**Interfaces:**
- Produces: A new `feature_sets` table in `registry.db`.

- [ ] **Step 1: Modify `init_all_storage.py`**
Add the table creation for `feature_sets` in the `registry.db` section.

```python
    registry_conn.execute("""
        CREATE TABLE IF NOT EXISTS feature_sets (
            id TEXT PRIMARY KEY,
            version INTEGER,
            created_at BIGINT,
            epsilon DOUBLE,
            features_json TEXT,
            eval_score_json TEXT,
            is_active BOOLEAN
        )
    """)
```

- [ ] **Step 2: Commit**
```bash
git add core_engine/storage/init_all_storage.py
git commit -m "feat(storage): add feature_sets table to registry schema"
```

---

### Task 2: Implement Pydantic Models and DB Functions

**Files:**
- Modify: `core_engine/models/registry.py`

**Interfaces:**
- Produces: `FeatureItemDef`, `FeatureSetDef` classes and `save_feature_set`, `get_active_feature_set`, `get_all_feature_sets`, `set_active_feature_set` functions.

- [ ] **Step 1: Write Pydantic Models**
Add the models to `registry.py`:

```python
from typing import List, Dict, Any, Optional

class FeatureItemDef(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str
    fn: str
    params: Dict[str, Any]

class FeatureSetDef(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    version: int
    created_at: int
    epsilon: float
    features: List[FeatureItemDef]
    eval_score: Dict[str, float]
    is_active: bool
```

- [ ] **Step 2: Write DB Functions**
Add to `registry.py`:

```python
def save_feature_set(fs: FeatureSetDef):
    with FileLock(LOCK_PATH, timeout=30):
        conn = get_sqlite_conn(REGISTRY_DB_PATH)
        conn.execute("UPDATE feature_sets SET is_active = 0")
        conn.execute("""
            INSERT OR REPLACE INTO feature_sets (id, version, created_at, epsilon, features_json, eval_score_json, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (fs.id, fs.version, fs.created_at, fs.epsilon, json.dumps([f.model_dump() for f in fs.features]), json.dumps(fs.eval_score), fs.is_active))
        conn.commit()
        conn.close()

def get_active_feature_set() -> Optional[FeatureSetDef]:
    conn = get_sqlite_conn(REGISTRY_DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT id, version, created_at, epsilon, features_json, eval_score_json, is_active FROM feature_sets WHERE is_active = 1 LIMIT 1")
    row = cursor.fetchone()
    conn.close()
    if row:
        return FeatureSetDef(id=row[0], version=row[1], created_at=row[2], epsilon=row[3], features=json.loads(row[4]), eval_score=json.loads(row[5]), is_active=bool(row[6]))
    return None

def get_all_feature_sets() -> List[FeatureSetDef]:
    conn = get_sqlite_conn(REGISTRY_DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT id, version, created_at, epsilon, features_json, eval_score_json, is_active FROM feature_sets ORDER BY version DESC")
    rows = cursor.fetchall()
    conn.close()
    res = []
    for row in rows:
        res.append(FeatureSetDef(id=row[0], version=row[1], created_at=row[2], epsilon=row[3], features=json.loads(row[4]), eval_score=json.loads(row[5]), is_active=bool(row[6])))
    return res

def set_active_feature_set(version_id: str):
    with FileLock(LOCK_PATH, timeout=30):
        conn = get_sqlite_conn(REGISTRY_DB_PATH)
        conn.execute("UPDATE feature_sets SET is_active = 0")
        conn.execute("UPDATE feature_sets SET is_active = 1 WHERE id = ?", (version_id,))
        conn.commit()
        conn.close()
```

- [ ] **Step 3: Commit**
```bash
git add core_engine/models/registry.py
git commit -m "feat(models): add FeatureSet models and DB functions"
```

---

### Task 3: Update DataHub to use DB Feature Sets

**Files:**
- Modify: `core_engine/datahub/compute_features.py`

**Interfaces:**
- Consumes: `get_active_feature_set` from `registry.py`.

- [ ] **Step 1: Modify `compute_features_m1`**
Replace the file-reading logic with reading from DB.

```python
from core_engine.models.registry import get_active_feature_set

def compute_features_m1():
    conn = get_duckdb_conn()
    active_fs = get_active_feature_set()
    if not active_fs:
        return
        
    feature_list = [f.model_dump() for f in active_fs.features]
    exprs = parse_feature_json(feature_list)
    
    query = "SELECT * FROM raw_ohlcv_m1 ORDER BY ts ASC"
    df_raw = conn.execute(query).pl()
    
    if len(df_raw) == 0:
        return
        
    df_insert = df_raw.with_columns(exprs)
    feature_names = [feat.get("name") for feat in feature_list]
    select_cols = ["ts"] + feature_names
    df_insert = df_insert.select(select_cols)
    
    conn.execute("DROP TABLE IF EXISTS features_m1")
    conn.execute("CREATE TABLE features_m1 AS SELECT * FROM df_insert")
```

- [ ] **Step 2: Commit**
```bash
git add core_engine/datahub/compute_features.py
git commit -m "feat(datahub): use dynamic feature sets from DB"
```

---

### Task 4: Update Optimizer for HPO

**Files:**
- Modify: `core_engine/feature_selector/optimizer.py`

**Interfaces:**
- Consumes: `FeatureSetDef`, `save_feature_set` from `registry.py`.
- Produces: 3-trial Optuna study, saved to `registry.db`.

- [ ] **Step 1: Write `optimizer.py` implementation**
Update the script to use Optuna to search feature spaces, evaluate a LightGBM proxy, and save to DB.

```python
import os
import json
import optuna
from datetime import datetime
import lightgbm as lgb
from sklearn.metrics import accuracy_score
import polars as pl

from core_engine.models.registry import FeatureSetDef, FeatureItemDef, save_feature_set
from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.indicators.builder import parse_feature_json

DB_URL = "sqlite:///data/optuna_studies.db"

def evaluate_features_proxy(features_list):
    conn = get_duckdb_conn()
    df_raw = conn.execute("SELECT * FROM raw_ohlcv_m1 ORDER BY ts ASC").pl()
    if len(df_raw) < 100:
        return 0.0
    
    exprs = parse_feature_json(features_list)
    df_features = df_raw.with_columns(exprs).drop_nulls()
    
    df_labels = conn.execute("SELECT * FROM labels_m1 ORDER BY ts ASC").pl()
    df_joined = df_features.join(df_labels, on="ts", how="inner").drop_nulls()
    
    if len(df_joined) < 100:
        return 0.0
        
    feature_names = [f["name"] for f in features_list]
    X = df_joined.select(feature_names).to_pandas()
    y = df_joined.select(pl.col("direction").replace({"up": 1, "down": 0})).to_pandas()["direction"]
    
    split_idx = int(len(X) * 0.8)
    X_train, X_test = X.iloc[:split_idx], X.iloc[split_idx:]
    y_train, y_test = y.iloc[:split_idx], y.iloc[split_idx:]
    
    model = lgb.LGBMClassifier(n_estimators=50, random_state=42)
    model.fit(X_train, y_train)
    preds = model.predict(X_test)
    
    # Proxy metric (Accuracy as a stand-in for Sharpe in this simplified proxy)
    acc = accuracy_score(y_test, preds)
    return acc

def objective(trial):
    use_rsi = trial.suggest_categorical("use_rsi", [True, False])
    rsi_window = trial.suggest_int("rsi_window", 7, 21) if use_rsi else None
        
    use_ema = trial.suggest_categorical("use_ema", [True, False])
    ema_window = trial.suggest_int("ema_window", 10, 100) if use_ema else None
    
    feature_list = []
    if use_rsi:
        feature_list.append({"name": f"rsi_{rsi_window}", "fn": "rsi", "params": {"window": rsi_window}})
    if use_ema:
        feature_list.append({"name": f"ema_{ema_window}", "fn": "ema", "params": {"fast": 10, "slow": ema_window}})
        
    if not feature_list:
        return 0.0
        
    return evaluate_features_proxy(feature_list)

def run_feature_selection_study(n_trials=3):
    study = optuna.create_study(
        direction="maximize",
        storage=DB_URL,
        study_name="feature_selection",
        load_if_exists=True
    )
    study.optimize(objective, n_trials=n_trials)
    
    best_params = study.best_params
    feature_list = []
    if best_params.get("use_rsi"):
        feature_list.append(FeatureItemDef(name=f"rsi_{best_params['rsi_window']}", fn="rsi", params={"window": best_params['rsi_window']}))
    if best_params.get("use_ema"):
        feature_list.append(FeatureItemDef(name=f"ema_{best_params['ema_window']}", fn="ema", params={"fast": 10, "slow": best_params['ema_window']}))
        
    version = int(datetime.now().timestamp())
    version_id = f"v{version}"
    
    fs_def = FeatureSetDef(
        id=version_id,
        version=version,
        created_at=version,
        epsilon=0.001,
        features=feature_list,
        eval_score={"proxy_accuracy": study.best_value},
        is_active=True
    )
    
    save_feature_set(fs_def)
    return version_id
```

- [ ] **Step 2: Commit**
```bash
git add core_engine/feature_selector/optimizer.py
git commit -m "feat(feature_selector): run Optuna with LightGBM proxy and save best set to DB"
```

---

### Task 5: Update API Endpoints

**Files:**
- Modify: `api/main.py`

**Interfaces:**
- Consumes: DB logic from `registry.py`, APScheduler logic.

- [ ] **Step 1: Modify `main.py` endpoints**
Import models, use APScheduler, and query DB directly.

```python
# At top of main.py
from core_engine.models.registry import get_all_feature_sets, set_active_feature_set

# Replace existing /api/feature_selector/run
@app.post("/api/feature_selector/run")
async def trigger_feature_selector():
    from core_engine.feature_selector.optimizer import run_feature_selection_study
    # Trigger using global APScheduler instance configured at startup
    scheduler.add_job(run_feature_selection_study, args=[3])
    return {"status": "Job triggered", "details": "Optuna study will run for 3 trials in the background"}

# Replace /api/feature_selector/versions
@app.get("/api/feature_selector/versions")
async def get_feature_versions():
    try:
        sets = get_all_feature_sets()
        data = [fs.model_dump() for fs in sets]
        return {"data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Replace /api/feature_selector/set_active_version
@app.post("/api/feature_selector/set_active_version/{version_id}")
async def set_active_version_route(version_id: str):
    try:
        set_active_feature_set(version_id)
        from core_engine.datahub.compute_features import compute_features_m1
        # Trigger immediate recompute of features since active set changed
        scheduler.add_job(compute_features_m1)
        return {"status": "success", "active_version": version_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

- [ ] **Step 2: Commit**
```bash
git add api/main.py
git commit -m "feat(api): connect feature selector endpoints to DB and APScheduler"
```
