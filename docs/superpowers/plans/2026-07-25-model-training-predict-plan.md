# Model Training & Predict Service Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the background training job for all 10 models with HPO, create a ModelFactory for dynamic predictions, and normalize output to fix the empty Live Signal.

**Architecture:** 
- The `/api/models/train_all` endpoint delegates to an APScheduler background job that sequentially trains 10 models.
- During training, model status is marked as `TRAINING` in `registry.db`.
- A `ModelFactory` dynamically maps model IDs to their Wrapper classes.
- All Wrappers normalize output to `(direction_str, confidence_float)` with uppercase direction (e.g., "UP" or "BUY").

**Tech Stack:** Python, FastAPI, DuckDB, SQLite, APScheduler, XGBoost, CatBoost, LightGBM, Optuna.

## Global Constraints

- No wildcards in permissions.
- Must follow strict TDD where applicable (although ML wrappers are hard to unit test, testing factory is easy).
- Code must not crash if a model fails to predict; log error and skip.
- Use `chrome-devtools-mcp` to verify the UI.

---

### Task 1: Registry Updates & Status Functions

**Files:**
- Modify: `core_engine/models/registry.py`

**Interfaces:**
- Produces: `update_model_status(model_id: str, status: str)` and `insert_training_placeholder(model_id: str)`

- [ ] **Step 1: Write the failing test**

```python
# Create tests/core_engine/models/test_registry.py
def test_insert_training_placeholder():
    from core_engine.models.registry import insert_training_placeholder, get_active_models
    insert_training_placeholder("test_model_v1")
    # Verify it doesn't crash and status is TRAINING
    import sqlite3
    import os
    db_path = os.path.join(os.path.dirname(__file__), '../../../data/registry.db')
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT status FROM models WHERE id='test_model_v1'")
    assert cursor.fetchone()[0] == 'TRAINING'
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/core_engine/models/test_registry.py -v`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

```python
# In core_engine/models/registry.py
def insert_training_placeholder(model_id: str):
    conn = get_sqlite_conn(REGISTRY_DB)
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO models (id, status, last_trained, best_params_json, metrics_json, artifact_path)
        VALUES (?, 'TRAINING', 0, '{}', '{}', '')
        ON CONFLICT(id) DO UPDATE SET status='TRAINING'
    """, (model_id,))
    conn.commit()

def update_model_status(model_id: str, status: str):
    conn = get_sqlite_conn(REGISTRY_DB)
    cursor = conn.cursor()
    cursor.execute("UPDATE models SET status=? WHERE id=?", (status, model_id))
    conn.commit()
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/core_engine/models/test_registry.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add tests/core_engine/models/test_registry.py core_engine/models/registry.py
git commit -m "feat(models): add registry functions for TRAINING status"
```

---

### Task 2: Implement Model Factory

**Files:**
- Create: `core_engine/models/factory.py`

**Interfaces:**
- Produces: `ModelFactory.get_wrapper(model_id: str, artifact_path: str)` returning an instance of the specific model wrapper.

- [ ] **Step 1: Write the failing test**

```python
# Create tests/core_engine/models/test_factory.py
def test_model_factory():
    from core_engine.models.factory import ModelFactory
    from core_engine.models.model_lightgbm import LightGBMWrapper
    
    wrapper = ModelFactory.get_wrapper("lightgbm_v1", "dummy.pkl")
    assert isinstance(wrapper, LightGBMWrapper)
```
*(Note: Create dummy class in test if needed to bypass joblib.load)*

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/core_engine/models/test_factory.py -v`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

```python
# core_engine/models/factory.py
import importlib

class ModelFactory:
    _registry = {
        "lightgbm": ("core_engine.models.model_lightgbm", "LightGBMWrapper"),
        "xgboost": ("core_engine.models.model_xgboost", "XGBoostWrapper"),
        "catboost": ("core_engine.models.model_catboost", "CatBoostWrapper"),
        "extratrees": ("core_engine.models.model_extratrees", "ExtraTreesWrapper"),
        "knn": ("core_engine.models.model_knn", "KNNWrapper"),
        "logreg": ("core_engine.models.model_logreg", "LogisticRegressionWrapper"),
        "randomforest": ("core_engine.models.model_randomforest", "RandomForestWrapper"),
        "ridge": ("core_engine.models.model_ridge", "RidgeWrapper"),
        "sarimax": ("core_engine.models.model_sarimax", "SARIMAXWrapper"),
        "svm": ("core_engine.models.model_svm", "SVMWrapper"),
    }

    @classmethod
    def get_wrapper(cls, model_id: str, artifact_path: str):
        prefix = model_id.split("_")[0]
        if prefix not in cls._registry:
            raise ValueError(f"Unknown model prefix: {prefix}")
            
        module_name, class_name = cls._registry[prefix]
        module = importlib.import_module(module_name)
        wrapper_class = getattr(module, class_name)
        
        return wrapper_class(artifact_path)
```

- [ ] **Step 4: Run test to verify it passes**

*(You may need to mock joblib in the test so it doesn't fail on missing .pkl file)*

- [ ] **Step 5: Commit**

```bash
git add tests/core_engine/models/test_factory.py core_engine/models/factory.py
git commit -m "feat(models): implement ModelFactory for dynamic wrapper loading"
```

---

### Task 3: Normalize Predict Outputs to UP/DOWN/FLAT

**Files:**
- Modify: `core_engine/models/model_*.py` (all 10 models)

**Interfaces:**
- Consumes: Nothing
- Produces: Normalized strings `UP`, `DOWN`, `FLAT` instead of `up`, `down`, `flat` in all wrapper `predict()` methods.

- [ ] **Step 1: Write script to replace "up" with "UP" in all predict methods**

```bash
# Modify wrappers manually or via script to ensure `pred_str` is converted to upper case.
# Example in model_xgboost.py:
# rev_direction_map = {1: "UP", 0: "DOWN", 2: "FLAT"}
```

- [ ] **Step 2: Commit**

```bash
git add core_engine/models/model_*.py
git commit -m "feat(models): normalize wrapper outputs to UPPERCASE for Aggregator"
```

---

### Task 4: Background Training Job

**Files:**
- Create/Modify: `core_engine/models/trainer.py`

**Interfaces:**
- Produces: `run_train_all_job()` which loops through all 10 models, calls `insert_training_placeholder`, runs Optuna (by calling their `train_model()`), then moves to the next.

- [ ] **Step 1: Write implementation**

```python
# In core_engine/models/trainer.py
from core_engine.models.registry import insert_training_placeholder
from core_engine.models.factory import ModelFactory
import importlib

def run_train_all_job():
    models = list(ModelFactory._registry.keys())
    for prefix in models:
        model_id = f"{prefix}_v1"
        try:
            insert_training_placeholder(model_id)
            module_name, _ = ModelFactory._registry[prefix]
            module = importlib.import_module(module_name)
            if hasattr(module, 'train_model'):
                print(f"Training {model_id}...")
                module.train_model() # This saves as ACTIVE
            else:
                print(f"Skipping {model_id}, no train_model found.")
        except Exception as e:
            print(f"Failed to train {model_id}: {e}")
```

- [ ] **Step 2: Commit**

```bash
git add core_engine/models/trainer.py
git commit -m "feat(models): background job to train all models sequentially"
```

---

### Task 5: API Endpoint for Train All

**Files:**
- Modify: `api/routes/models_api.py` or `api/main.py`

**Interfaces:**
- Consumes: `run_train_all_job` from `core_engine/models/trainer.py`
- Produces: HTTP 200 `{"status": "training_started"}`

- [ ] **Step 1: Write implementation**

```python
# In api/main.py or wherever /api/models/train_all is defined
from core_engine.models.trainer import run_train_all_job
from apscheduler.schedulers.background import BackgroundScheduler

# Ensure scheduler is accessible
@app.post("/api/models/train_all")
async def train_all_models():
    # Pass it to background scheduler
    scheduler.add_job(run_train_all_job, 'date')
    return {"status": "training_started"}
```

- [ ] **Step 2: Commit**

```bash
git add api/main.py
git commit -m "feat(api): make train_all async via APScheduler"
```

---

### Task 6: Refactor Predict Service

**Files:**
- Modify: `core_engine/predict/predict_service.py`

**Interfaces:**
- Consumes: `ModelFactory.get_wrapper()`

- [ ] **Step 1: Rewrite run_predict**

```python
# Remove the `if model_meta.id.startswith("lightgbm"):` hardcode.
# Replace with:
from core_engine.models.factory import ModelFactory

for model_meta in active_models:
    try:
        wrapper = ModelFactory.get_wrapper(model_meta.id, model_meta.artifact_path)
        pred_str, conf = wrapper.predict(latest_row)
        
        results.append(PredictionRecord(
            timestamp=ts,
            model_id=model_meta.id,
            prediction=pred_str, # Will be UP/DOWN/FLAT
            confidence=conf
        ))
    except Exception as e:
        print(f"Prediction failed for {model_meta.id}: {e}")
        continue # Skip failing models
```

- [ ] **Step 2: Commit**

```bash
git add core_engine/predict/predict_service.py
git commit -m "feat(predict): use ModelFactory and skip failing models"
```
