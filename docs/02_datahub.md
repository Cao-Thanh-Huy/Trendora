# 02 — DataHub

## Mục đích
Kho dữ liệu trung tâm (DuckDB) + executor tính toán feature. **Không tự "sáng tạo" feature** — chỉ tính đúng combo/param mà Feature Selector đã chọn (từ `selected_feature_set_v{n}.json`).

## Schema DuckDB

```sql
CREATE TABLE raw_ohlcv_m1 (
    ts BIGINT PRIMARY KEY,   -- epoch ms, open time của nến
    open DOUBLE, high DOUBLE, low DOUBLE, close DOUBLE, volume DOUBLE
);

CREATE TABLE features_m1 (
    ts BIGINT PRIMARY KEY,
    -- các cột động, thêm bằng ALTER TABLE theo selected_feature_set hiện hành
    FOREIGN KEY (ts) REFERENCES raw_ohlcv_m1(ts)
);

CREATE TABLE features_experimental (
    ts BIGINT,
    feature_name TEXT,
    value DOUBLE
    -- long format, tránh phải ALTER TABLE liên tục khi user thử cột tùy ý qua UI
);

CREATE TABLE labels_h1 (
    h1_ts BIGINT PRIMARY KEY,     -- timestamp mở cây H1
    open DOUBLE, high DOUBLE, low DOUBLE, close DOUBLE, volume DOUBLE,  -- resampled từ M1
    direction TEXT,               -- 'up' | 'down' | 'flat', tính theo epsilon hiện hành
    pct_change DOUBLE
);
```

> Lưu ý: `features_m1` dùng wide format (ALTER TABLE ADD COLUMN khi feature set đổi version) vì đây là bảng production, cần query nhanh cho training/predict. `features_experimental` dùng long format vì user có thể thêm/xóa tùy ý qua UI mà không cần schema migration.

## Resample M1 → H1 (cho label, không phải cho feature input)
```sql
INSERT INTO labels_h1
SELECT
    (ts / 3600000) * 3600000 AS h1_ts,
    first(open ORDER BY ts) AS open,
    max(high) AS high,
    min(low) AS low,
    last(close ORDER BY ts) AS close,
    sum(volume) AS volume,
    NULL AS direction,   -- fill ở bước sau khi có epsilon
    NULL AS pct_change
FROM raw_ohlcv_m1
WHERE ts >= ? AND ts < ?   -- chỉ cây H1 mới hoàn thành
GROUP BY 1
ON CONFLICT (h1_ts) DO NOTHING;
```
Sau đó tính `pct_change` và `direction` dựa trên `close` hiện tại vs `close` H1 trước, so với `epsilon` (từ config/Optuna).

## Indicator module nội bộ (`indicators/`, thay TA-Lib)
Viết bằng Polars, mỗi hàm nhận `window`/`param` làm argument (để Optuna search được), input là Polars DataFrame/Series từ `raw_ohlcv_m1`, **không dùng pandas**.

```python
import polars as pl

def sma(df: pl.DataFrame, window: int) -> pl.Series:
    return df["close"].rolling_mean(window)

def ema(df: pl.DataFrame, span: int) -> pl.Series:
    return df["close"].ewm_mean(span=span)

def macd(df: pl.DataFrame, fast: int, slow: int, signal: int) -> pl.DataFrame:
    macd_line = ema(df, fast) - ema(df, slow)
    signal_line = macd_line.ewm_mean(span=signal)
    return pl.DataFrame({"macd": macd_line, "signal": signal_line, "hist": macd_line - signal_line})

def bollinger(df: pl.DataFrame, window: int, k: float) -> pl.DataFrame:
    mid = df["close"].rolling_mean(window)
    std = df["close"].rolling_std(window)
    return pl.DataFrame({"bb_mid": mid, "bb_upper": mid + k*std, "bb_lower": mid - k*std})

def rsi(df: pl.DataFrame, window: int) -> pl.Series:
    delta = df["close"].diff()
    gain = delta.clip(lower_bound=0)
    loss = (-delta).clip(lower_bound=0)
    avg_gain = gain.ewm_mean(alpha=1/window)   # Wilder's smoothing ~ ewm alpha=1/window
    avg_loss = loss.ewm_mean(alpha=1/window)
    rs = avg_gain / avg_loss
    return 100 - (100 / (1 + rs))
```

**Task bắt buộc trước khi dùng thật**: viết unit test so khớp output của `rsi()`/`macd()` với 1 nguồn tham chiếu đáng tin (VD: giá trị tính tay hoặc so với TA-Lib chạy 1 lần offline trong môi trường dev để kiểm chứng công thức) — chỉ dùng để verify lúc viết code, không đưa TA-Lib vào runtime dependency.

## Cơ chế compute khi có data mới
1. Connectors ghi xong `raw_ohlcv_m1` mới.
2. Đọc `selected_feature_set_v{n}.json` hiện hành (xem `03_feature_selector_hpo.md`).
3. Với mỗi feature trong set: load đủ window cần thiết từ `raw_ohlcv_m1` (chỉ N dòng gần nhất, không load toàn bộ lịch sử), tính bằng module `indicators/`, ghi/append vào `features_m1`.
4. Nếu feature set version thay đổi (sau weekly HPO): cần backfill lại toàn bộ `features_m1` theo set mới — job riêng, không chạy trong luồng hourly.

## Checklist implementation
- [ ] Định nghĩa schema DuckDB (script `init_db.py`)
- [ ] Viết module `indicators/` với unit test
- [ ] Viết `compute_features(new_raw_rows, feature_set) -> None` (incremental)
- [ ] Viết `resample_to_h1() -> None` + logic tính `direction`/`pct_change` theo epsilon
- [ ] Viết `backfill_features(feature_set_version)` cho trường hợp đổi feature set
- [ ] API nội bộ cho FastAPI đọc (read_only) — xem `09_storage_and_concurrency.md`
