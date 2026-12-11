# Frontend Design & Product Blueprint (`FRONTEND_IDEA.md`)

**Project:** AI-Based Energy Consumption Prediction System  
**Active Model:** Tuned Random Forest Regressor (`models/random_forest_tuned.joblib`, 23.8 MB)  
**Frontend Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Lucide Icons  
**Primary API Source:** Python FastAPI ML Service (`ml-service/src/api/`)

> This blueprint translates the two research documents ([`AI-Based Energy Consumption Prediction System-Revised .pdf`](../research/AI-Based%20Energy%20Consumption%20Prediction%20System-Revised%20.pdf) and [`MCA2205.pdf`](../research/MCA2205.pdf)) and the trained Tuned Random Forest pipeline into a complete, user-centric web dashboard design.

---

## 1. What Is the Model Used For? (Purpose & Value Proposition)

### Core Task: Short-Term Load Forecasting (STLF)
The system forecasts a household's **next-hour mean active electricity power (`Global_active_power` in kW)** strictly from past consumption history and calendar time — with **zero future data leakage**.

### Practical Use Cases Displayed to Users
1. **Next-Hour Demand Planning (Homeowners / Smart-Home Users):**
   - Know in advance whether the upcoming hour is heading toward **Low** (`< 0.65 kW`), **Moderate** (`0.65–1.40 kW`), **High** (`1.40–2.40 kW`), or **Peak** (`≥ 2.40 kW`) load.
   - Delay heavy appliances (washing machine, oven, water heater) when a **Peak** hour is forecasted, reducing bill spikes and breaker stress.
2. **Proof That ML Beats Naive Forecasting (Evaluators / Researchers / Smart-Grid Planners):**
   - Side-by-side proof against **Persistence Forecasting** ($\hat{y}_{t+1} = y_t$) and **Linear Regression**.
   - On 5,185 untouched chronological test hours, the Tuned Random Forest lowers MAE from **0.3728 kW** (Persistence) to **0.3239 kW** (**13.12% error reduction**) and raises $R^2$ from **0.3291** to **0.5555**.
3. **Edge-Ready Efficiency Storytelling:**
   - Depth pruning (`max_depth`: `20 → 10`) cut model storage by **88.2%** (`201.7 MB → 23.8 MB`) while improving accuracy — making it practical for lightweight edge smart-meter gateways.

---

## 2. Verified Model & Dataset Contract (Frontend Must Respect)

Every chart, form validation rule, and label in the frontend must mirror the verified ML pipeline:

| Property | Exact Value | Source |
| :--- | :--- | :--- |
| **Algorithm** | `RandomForestRegressor_Tuned` (`n_estimators=250, max_depth=10, min_samples_leaf=2, max_features=1.0`) | `random_forest_tuned_metadata.json` |
| **Target Output** | Next-hour mean `Global_active_power` (`kW`), `horizon = "next_1_hour"` | `src/ml/features.py`, `src/ml/predict.py` |
| **8 Input Features** | `lag_1`, `lag_2`, `lag_3`, `lag_24`, `rolling_mean_3h`, `rolling_mean_24h`, `hour` (`0–23`), `day_of_week` (`0=Mon..6=Sun`) | `HOURLY_FEATURE_COLUMNS` |
| **Dataset Scope** | UCI Individual Household Electric Power Consumption (Sceaux, France; Dec 2006 – Nov 2010) | Both research PDFs |
| **Data Volume** | 2,075,259 minute readings → **34,589 hourly steps** (421 interpolated) → **34,565 feature rows** | `final_experiment_summary.md` |
| **Chronological Split** | **70% Train** (24,195) · **15% Validation** (5,185) · **15% Test** (5,185) — no shuffling | `src/ml/preprocessing.py` |
| **Benchmark Metrics (Test)** | MAE `0.3239 kW` · RMSE `0.4682 kW` · $R^2$ `0.5555` · MAPE `44.19%` ($\epsilon = 10^{-4}$ kW) | `random_forest_tuned_metadata.json` |

---

## 3. Site Map & Page Architecture (Aligned to Existing `frontend/src/app/`)

The repository already contains Next.js 16 App Router routes under `frontend/src/app/`. Rather than replacing the structure arbitrarily, map the energy forecasting experience cleanly onto those routes (plus updating `src/lib/navigation.ts`):

| Route | Page Name | Purpose & What User Sees |
| :--- | :--- | :--- |
| `/` | **System Overview & KPI Hub** | Hero banner explaining 1-hour residential load forecasting, live API status indicator (`GET /health`), 4 headline KPI cards (`0.3239 kW Test MAE`, `+13.12% vs Persistence`, `34,589 Hours`, `23.8 MB Tuned Model`), interactive quick-try widget, and clear navigation into the 3 core workspaces. |
| `/intelligence` | **Live Next-Hour Prediction Studio** | Primary interactive workspace where users run forecasts in 3 modes (Real Test-Set Replay, 24-Hour History Auto-Features, or Manual 8-Feature What-If Sliders), inspect the kW gauge, confidence band, load tier alert, and Persistence comparison. |
| `/intelligence/cortex` | **UCI Telemetry & Historical Data Explorer** | Visual explorer for the 34,589 hourly readings (`GET /data/summary`, `GET /data/hourly`): date-range time-series viewer, 24-hour diurnal curve, 7-day weekly pattern, and chronological 70/15/15 split timeline. |
| `/intelligence/evaluations` | **Model Benchmarks, Tuning & Explainability** | Complete experimental dashboard (`GET /metrics/models`, `/metrics/tuning`, `/metrics/predictions`, `/metrics/feature-importance`): 4-model comparison table, 168-hour Actual vs. Predicted overlay, 20-trial hyperparameter search explorer, and Gini feature importance chart. |
| `/research` | **Research Paper, Architecture & Limitations** | Presents IEEE paper & MCA2205 report methodology, mathematical definitions of the 8 features, pipeline architecture diagram, and transparent **Limitations & Future Work** disclosures. |

*(Legacy template sub-pages like `realm`, `expert-opportunities`, `data-partnerships`, `contact` can either be retired/redirected or repurposed — e.g., `contact` for project team credits: Dharamraj Prasad Yadav, Yash Kumar, Saurabh Kumar, supervised by Dr. Amit Kumar Pandey, Galgotias University).*

---

## 4. How to Display the Model to the User (UI Component Design)

### A. Live Prediction Result Card (Hero Output Component)
Never display just a raw decimal like `1.5753`. Present the prediction with context so any user understands what it means:

```text
+-------------------------------------------------------------------------+
| NEXT-HOUR FORECAST (19:00 – 20:00)               [ STATUS: HIGH LOAD ]  |
|                                                                         |
|     1.5753 kW                 Expected Error Band: 1.25 – 1.90 kW       |
|   (± 0.3239 kW MAE)           (Based on held-out Test MAE = 0.3239 kW)  |
|                                                                         |
|  vs. Current Hour (lag_1): 1.2500 kW   -->   +0.3253 kW (+26.0% rise)   |
|  vs. Persistence Baseline: 1.2500 kW   (AI adjusts for 18:00 evening)   |
|                                                                         |
|  Est. 1-Hour Energy: 1.58 kWh  |  Appliance Context: ~1.5× base + oven  |
+-------------------------------------------------------------------------+
```

**Visual elements to include:**
1. **Radial / Linear Load Meter:** Color-coded across the 4 tiers:
   - **Low (`< 0.65 kW`):** Emerald/Teal — standby / overnight idle.
   - **Moderate (`0.65 – 1.40 kW`):** Sky Blue — normal household background + lighting/TV.
   - **High (`1.40 – 2.40 kW`):** Amber — active cooking / evening peak buildup.
   - **Peak (`≥ 2.40 kW`):** Coral/Red — heavy multi-appliance demand; recommend shifting deferrable loads.
2. **Uncertainty / Error Band Pill:** Always show `[pred - 0.3239, pred + 0.3239] kW` (clipped at `>= 0`) using `confidence_band` from `POST /predict`, so users never mistake an ML point estimate for an exact guarantee.
3. **Persistence Comparison Delta:** Show `delta_from_current_kw` (`predicted - lag_1`). When `hour` is 18:00–20:00, users visually see the Random Forest anticipating evening ramp-up rather than blindly copying `lag_1`.
4. **24-Hour Context Sparkline + Forecast Extension:** Plot the past 24 hours (`t-23 .. t`) as a solid line and extend to `t+1` with a dashed forecast point + shaded `±0.3239 kW` error ribbon (and if testing a historical sample from `/data/sample-window`, plot the **actual** `t+1` star marker right beside it!).

---

### B. Three Input Modes (Solving the "8-Feature UX Problem")

A raw homeowner does **not** know what `rolling_mean_24h` or `lag_24` means off the top of their head. The frontend solves this with **three progressive tabs** on `/intelligence`:

#### Tab 1: **Real Test-Set Replay (Recommended First Experience)**
- **Why:** Best for viva/evaluators and first-time visitors; requires zero manual typing and proves real accuracy against unseen test data.
- **How it works:**
  - User picks a split (`Test Set (5,185 hrs)` default, or `Validation`) and drags a sample index slider (`0..5184`) or clicks **"Next Random Hour"**.
  - Frontend calls `GET /data/sample-window?split=test&index=N`, draws the 24h chart, and auto-submits the 8 features to `POST /predict`.
  - UI renders **3 numbers side-by-side**: **Tuned RF Forecast**, **Persistence Guess**, and **True Observed Power** + absolute error (`|actual - predicted| kW`).

#### Tab 2: **24-Hour Meter History Mode (Practical User Mode)**
- **Why:** Mirrors how a smart meter works — user only supplies hourly readings (`kW`) and current timestamp, never manual rolling math.
- **How it works:**
  - User picks an observation date & hour (or clicks a preset profile: *"Typical Winter Evening"*, *"Weekend Morning"*, *"Overnight Standby"*) and edits any of the 24 hourly bars/inputs (`t-23` through `t`).
  - Frontend calls `POST /predict/from-history` with `{ observation_timestamp, hourly_power_kw }`.
  - Backend automatically calculates `lag_1`, `lag_2`, `lag_3`, `lag_24`, `rolling_mean_3h`, `rolling_mean_24h`, `hour`, `day_of_week`, runs the model, and returns the forecast + echoed features.

#### Tab 3: **Expert 8-Feature "What-If" Simulator (Sensitivity Explorer)**
- **Why:** Demonstrates feature importance interactively (especially `lag_1` at ~61% Gini importance vs `hour` and `lag_24`).
- **How it works:**
  - 8 clean controls grouped logically:
    - **Recent Momentum (`kW`):** `lag_1` (t), `lag_2` (t-1), `lag_3` (t-2), `rolling_mean_3h`
    - **Daily Memory (`kW`):** `lag_24` (same hour yesterday), `rolling_mean_24h`
    - **Calendar Context:** `hour` dropdown/clock (`00:00`–`23:00`), `day_of_week` pills (`Mon`–`Sun`)
  - Helper **"Auto-sync rolling averages"** toggle optionally recalculates `rolling_mean_3h` from `(lag_1 + lag_2 + lag_3)/3` unless unlocked for manual testing.
  - Client-side validation mirrors Pydantic rules (`>= 0`, `hour ∈ [0,23]`, `day_of_week ∈ [0,6]`, finite numbers).

---

### C. Model Readiness & Unavailable (`503`) Fallback Banner
Per `MCA2205.pdf` Section 4.3 & TC-11:
- On app load, call `GET /health` and `GET /model-info`.
- If `prediction_available === false` or `POST /predict` returns `503 Service Unavailable`:
  - Show a clear amber/red status banner (*"Prediction Engine Offline — Model artifact unavailable on ML server"*).
  - Disable submit buttons gracefully without showing raw stack traces or fake numbers.
  - Keep read-only benchmark & dataset exploration views usable if CSV artifacts are available.

---

### D. Transparency & Limitations Disclosure Panel (Mandatory Academic Honesty)
Every prediction page and `/research` must include an expandable **"Model Scope & Known Limitations"** card directly reflecting the research papers:
- **Single-Household Training:** Built from 1 home in Sceaux, France — absolute kW scale may differ for other homes or climates.
- **No Weather Inputs:** Does not yet include outdoor temperature, humidity, or solar irradiance.
- **1-Hour Horizon Only:** Predicts only the next single hour (`t+1`), not 24-hour multi-step sequences.
- **MAPE Near Zero:** Low standby hours (`< 0.15 kW`) inflate percentage error (`44.19%` test MAPE); **MAE (`0.3239 kW`)** and **RMSE (`0.4682 kW`)** are the reliable physical gauges.

---

## 5. Step-by-Step: What the User Has To Do (User Workflows)

### Workflow 1: First-Time Visitor / Viva Examiner (30 Seconds)
1. **Open `/`** → Confirm green **"ML Model Ready (RandomForestRegressor_Tuned)"** badge in header (`GET /health`).
2. **Open `/intelligence`** → Default tab is **Real Test-Set Replay**.
3. **Pick a test timestamp** (or click **"Random Test Hour"**) → Watch the 24-hour history curve load alongside the Tuned RF forecast, Persistence guess, and actual recorded kW.
4. **Open `/intelligence/evaluations`** → Inspect the 4-model leaderboard table, scroll the 168-hour tracking chart, and verify why `max_depth=10` beat `max_depth=20`.

### Workflow 2: Homeowner Running a Custom Scenario
1. **Open `/intelligence` → Switch to "24-Hour History" tab**.
2. **Select a baseline preset** (e.g., *"Evening Ramp-Up"*) or enter/paste the last 24 hourly smart-meter kW values and select the current hour/day.
3. **Click "Forecast Next Hour"** → View predicted kW, load tier (`Low/Moderate/High/Peak`), expected error range (`±0.3239 kW`), and whether consumption is projected to rise or fall from `lag_1`.
4. **Act on the recommendation** → If **Peak** (`≥ 2.40 kW`), optionally defer heavy loads to off-peak hours shown in the **24-Hour Diurnal Curve** on `/intelligence/cortex`.

### Workflow 3: Analyst Exploring Historical Data & Feature Sensitivity
1. **Open `/intelligence/cortex`** → Filter `GET /data/hourly` by date range (2006–2010) and step resolution (`1h`, `6h`, `24h`).
2. **Inspect diurnal & weekday profiles** → Identify peak residential hours (typically morning 07–09h and evening 18–22h).
3. **Switch to `/intelligence` → "What-If Sliders" tab** → Vary `lag_1` vs `hour` vs `lag_24` and observe how strongly `lag_1` (61.1% Gini importance) steers the prediction.

---

## 6. Exact Frontend-to-API Binding Reference

| UI View / Component | HTTP Method & Endpoint | Query / Request Payload | Key Response Fields Displayed |
| :--- | :--- | :--- | :--- |
| Header Status Pill | `GET /health` | — | `status`, `model_loaded`, `dataset_available` |
| Model Specs Drawer | `GET /model-info` | — | `model_name`, `hyperparameters`, `artifact_size_mb`, `features`, `limitations` |
| Expert What-If Form | `POST /predict` | `{ lag_1, lag_2, lag_3, lag_24, rolling_mean_3h, rolling_mean_24h, hour, day_of_week }` | `prediction_kw`, `load_level`, `confidence_band`, `delta_from_current_kw` |
| 24-Hour History Form | `POST /predict/from-history` | `{ observation_timestamp, hourly_power_kw[24+] }` | Same as `/predict` + `target_timestamp` & computed `input_features` |
| Batch CSV Upload (Optional) | `POST /predict/batch` | `{ items: PredictionRequest[] }` | `predictions[]`, `count` |
| Test Replay Selector | `GET /data/sample-window` | `?split=test&index=0` | `history_24h`, `features`, `actual_next_hour_kw`, `target_timestamp` |
| Dataset KPI & Profiles | `GET /data/summary` | — | `power_stats_kw`, `chronological_splits`, `hourly_profile[24]`, `weekday_profile[7]` |
| Time-Series Explorer Chart | `GET /data/hourly` | `?start=...&end=...&offset=0&limit=168&step=1` | `total_matching`, `records[{timestamp, global_active_power_kw}]` |
| Benchmark Leaderboard | `GET /metrics/models` | — | 4 models with Val/Test MAE, RMSE, $R^2$, MAPE, size MB, `% reduction` |
| Tuning Trials Explorer | `GET /metrics/tuning` | — | 20 candidate rows + `best_candidate_id` + original vs tuned metrics |
| Actual vs Predicted Chart | `GET /metrics/predictions` | `?offset=0&limit=168&step=1` | `records[]` with actual + all 4 models' forecasts + residuals |
| Feature Importance Chart | `GET /metrics/feature-importance` | — | Sorted 8 features with `importance` and `importance_pct` |

---

## 7. Recommended Frontend Tech & Implementation Checklist

1. **Charting Library:** Install `recharts` (lightweight, declarative React SVG charts for Next.js) or `lightweight-charts` for smooth 168h time-series zoom, bar comparisons, and error bands.
2. **Typed API Client (`frontend/src/lib/api.ts`):** Create strict TypeScript interfaces mirroring `ml-service/src/api/schemas.py` and read `NEXT_PUBLIC_ML_API_URL` (or Next.js `/api/ml/*` rewrite proxy — see `ARCHITECTURE_AND_COMMUNICATION.md`).
3. **Client Validation (`zod` is already in `node_modules` or pure TS):** Validate non-negative numbers, `0 <= hour <= 23`, `0 <= day_of_week <= 6`, and finite values before network calls.
4. **Error & Loading States:** Skeleton loaders for charts, explicit retry button if FastAPI is offline, and graceful `503` banner when model serving is disabled.
