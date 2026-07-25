# Phase 7: Backtest & Promotion Engine Design

## Overview
Phase 7 implements the automated Backtest and Promotion engine. It evaluates newly trained models against historical data, compares their performance (primarily Win Rate) against the currently active models, and makes promotion decisions.

Additionally, based on user feedback, this phase will also enhance the **Models UI** to clearly show which models are `TRAINING`, `ACTIVE`, or `FAILED`.

## Requirements & Design Decisions (From User Interview)

### 1. Backtest Engine Parameters
- **Initial Capital:** 10,000 USDT.
- **Trading Fees:** Taker fee 0.05% (OKX VIP0 standard).
- **Time Range:** Default backtest runs on the last 30 days of 1-minute candles.
- **Storage:** The full historical equity curve (candle-by-candle) of backtests will be stored in **DuckDB** to allow detailed charting without re-computation. Summary metrics will be stored in SQLite `registry.db`.

### 2. Promotion Logic
- **Primary Metric:** **Win Rate** will be the main metric for promotion decisions.
- **`min_improvement_pct`:** `> 0%`. If the newly trained model has a Win Rate strictly greater than the old model, it is instantly promoted (Active).
- **`warning_band_pct`:** If the new model is worse or equal, it is logged with a "Yellow" warning status in the Promotion Log, and the old model is kept Active.
- **Model Retention (Top 3):** Instead of deleting or overwriting old versions of a model, the system will retain up to the **Top 3 versions** of each algorithm (based on their Win Rate or promotion history). Any version beyond the top 3 worst performers will be safely retired/deleted. This ensures a fallback and historical reference.

### 3. Orchestration (Weekly Job)
- **Schedule:** The auto-retrain job (Feature -> Models -> Backtest -> Promote) runs at **00:10** weekly (to avoid collision with the 00:00 predict job).
- **Error Handling:** If the pipeline fails midway, it will **retry up to 3 times** before aborting and keeping the old models.

### 4. UI/UX Specifications
- **Models Page Enhancement:** Add clear UI badges (`ACTIVE` [Green], `TRAINING` [Yellow], `FAILED` [Red]) to the Models list so the user knows exactly what is happening in the background.
- **Backtest Chart:** Use Recharts `ComposedChart`. The Equity Curve will be a Line on top, and Drawdown will be a faded Bar/Area at the bottom.
- **Promotion Log:** Displayed as a Vertical Timeline (similar to a Git commit history) on the Model Metrics page, showing the evolution and promotion decisions (Green/Yellow/Red) for each model.

## Architecture & Data Flow

1. **Database Schema:**
   - `duckdb` (market_data.duckdb): Add table `backtest_equity_curves` (timestamp, model_id, equity, drawdown).
   - `sqlite` (registry.db): Add table `promotion_logs` (id, model_id, date, status, reason, win_rate_old, win_rate_new).

2. **Backend Modules:**
   - `core_engine/backtest/run_backtest.py`: Computes equity curve and win rate.
   - `core_engine/backtest/promoter.py`: Implements the 0% improvement logic based on Win Rate.
   - `api/routes/backtest.py`: Endpoints for UI to fetch equity curves and trigger manual backtests.
   - `core_engine/jobs.py`: Add the 00:10 weekly job with the 3-retry mechanism using tenacity or manual loops.

3. **Frontend Components:**
   - `webapp/src/pages/Models.jsx`: Update to poll or subscribe to model status and show badges.
   - `webapp/src/pages/Backtest.jsx`: Fetch from DuckDB and render the Recharts ComposedChart.
   - `webapp/src/components/metrics/PromotionTimeline.jsx`: New component rendering the vertical timeline.

## Verification
- Run manual backtest from UI and visually verify the ComposedChart.
- Inspect DuckDB to ensure equity curves are saved.
- Check Models UI to ensure `TRAINING` and `ACTIVE` badges appear during the weekly job.
