# System Architecture, Communication Flow & Backend vs. Direct ML Comparison

**Project:** AI-Based Energy Consumption Prediction System  
**Repository Areas:** `frontend/` (Next.js 16) · `backend/` (Planned Node/API Gateway) · `ml-service/` (Python FastAPI + Tuned Random Forest)  
**Model & Research Reference:** [`AI-Based Energy Consumption Prediction System-Revised .pdf`](./research/AI-Based%20Energy%20Consumption%20Prediction%20System-Revised%20.pdf) & [`MCA2205.pdf`](./research/MCA2205.pdf)

---

## 1. Two Architectural Options Explained

Because this repository has three service folders (`frontend/`, `backend/`, `ml-service/`), there are two ways to connect the UI to the Tuned Random Forest APIs implemented in [`ml-service/src/api/`](./ml-service/src/api/main.py):

### Option A: Direct Frontend ↔ ML Service (`Next.js` → `FastAPI`)
*(With optional Next.js Server-Side Rewrite / BFF Proxy at `/api/ml/*`)*

```text
+-----------------------+      HTTP/JSON (REST)       +------------------------------+
|  Frontend (Next.js)   | --------------------------> |  ML Service (Python FastAPI) |
|  Port 3000            | <-------------------------- |  Port 8000                   |
|  Browser + SSR/Proxy  |   Prediction, Data, Metrics |  random_forest_tuned.joblib  |
+-----------------------+                             |  hourly_consumption.csv      |
                                                      |  reports/metrics/*.csv       |
                                                      +------------------------------+
```

### Option B: Three-Tier Architecture (`Next.js` → `Backend API` → `FastAPI ML Service`)

```text
+-----------------------+    REST + Auth    +-----------------------+   Internal REST   +-----------------------+
|  Frontend (Next.js)   | ----------------> |  Backend (Node/Nest   | ----------------> |  ML Service (FastAPI) |
|  Port 3000            | <---------------- |  or FastAPI Core)     | <---------------- |  Port 8000 (Private)  |
|  UI & Charts          |   User/Org Data   |  Port 4000            |  kW Forecast JSON |  Stateless Inference  |
+-----------------------+                   +-----------+-----------+                   +-----------------------+
                                                        |
                                                        v
                                            +-----------------------+
                                            | Database & Cache      |
                                            | PostgreSQL / Timescale|
                                            | + Weather API / IoT   |
                                            +-----------------------+
```

---

## 2. How Backend, ML Service, and Frontend Communicate (Detailed Flows)

### A. Live Prediction Flow (24h History or 8 Features)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant FE as Frontend (Next.js :3000)
    participant BE as Backend / BFF (:4000 or Next /api)
    participant ML as ML Service (FastAPI :8000)
    participant DB as DB (Optional - Phase 2)

    User->>FE: Selects Test Window OR enters 24h meter values
    FE->>FE: Client-side validation (vals >= 0, hour 0..23, day 0..6)
    FE->>BE: POST /api/predict (or direct POST /predict/from-history)
    Note over BE,ML: Backend enriches user context (or passes straight through)
    BE->>ML: POST http://ml-service:8000/predict/from-history
    ML->>ML: Pydantic schema check + compute lag_1..lag_24 & rolling means
    ML->>ML: Run cached Tuned Random Forest (250 trees, max_depth=10)
    alt Model Ready
        ML-->>BE: 200 OK { prediction_kw, load_level, confidence_band, delta_from_current_kw }
        opt Phase 2 Audit Logging
            BE->>DB: Save prediction log (timestamp, inputs, prediction_kw)
        end
        BE-->>FE: 200 OK JSON Forecast
        FE-->>User: Render kW gauge, ±0.3239 kW band, Persistence comparison
    else Model Unavailable
        ML-->>BE: 503 Service Unavailable
        BE-->>FE: 503 Status
        FE-->>User: Show "Prediction Engine Offline" banner (no fake output)
    end
```

### B. Historical Telemetry & Benchmark Exploration Flow

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend (:3000)
    participant ML as ML Service (:8000)

    User->>FE: Opens /intelligence/cortex or /intelligence/evaluations
    par Parallel Read-Only Fetches
        FE->>ML: GET /data/summary
        FE->>ML: GET /data/hourly?offset=0&limit=168&step=1
        FE->>ML: GET /metrics/models
        FE->>ML: GET /metrics/feature-importance
    end
    ML-->>FE: Cached hourly stats, diurnal curve, 4-model benchmark, Gini weights
    FE-->>User: Interactive charts render immediately
```

### C. Startup & Health Readiness Contract

1. **ML Service Startup (`lifespan` in `ml-service/src/api/main.py`):**
   - Loads `models/random_forest_tuned.joblib` (23.8 MB) **once** into memory — never per request, never retraining at startup.
   - Loads `data/processed/hourly_consumption.csv` (34,589 rows) and metadata JSON into memory cache.
2. **Health Polling (`GET /health` & `GET /model-info`):**
   - Frontend (or Backend healthcheck) polls `/health` (`model_loaded`, `dataset_available`).
   - If `model_loaded === false`, UI disables Predict buttons and displays the `unavailable` status safely without exposing local filesystem paths (`D:\...`) or Python tracebacks.

---

## 3. Head-to-Head Comparison: Dedicated Backend + ML vs. Direct Frontend → ML

| Comparison Dimension | Option A: Direct Frontend → ML Service (or Next.js BFF Proxy) | Option B: Frontend → Dedicated Backend (`backend/`) → ML Service |
| :--- | :--- | :--- |
| **Network Latency** | **Lowest (1 hop):** Browser/Next.js → FastAPI (~2–15 ms inference). | **Slightly higher (2 hops):** Browser → Backend → FastAPI (+5–20 ms overhead). |
| **Setup & Deployment Complexity** | **Simple (2 processes):** Run `uvicorn` (8000) + `next dev` (3000). | **Higher (3+ processes):** Run Frontend (3000) + Backend (4000) + ML (8000) + DB. |
| **Security & API Key Hiding** | Browser direct calls expose ML host & CORS rules unless proxied via Next.js `rewrites` / Route Handlers. | **Strongest:** ML Service stays on a private internal network; Backend handles JWT/OAuth, RBAC, and rate limiting. |
| **Database & Prediction History** | No relational DB out of the box (stateless CSV/model files only). | **Full persistence:** PostgreSQL/TimescaleDB stores users, smart-meter streams, alert thresholds, and forecast audit logs. |
| **Multi-Household & External APIs** | Hard to manage per-user meters, weather API keys, or IoT webhooks cleanly inside inference code. | **Clean separation:** Backend fetches weather (temp/humidity/irradiance), reads user meter DB, builds 24h window, and calls stateless ML. |
| **Failure Isolation** | FastAPI downtime directly breaks all dynamic pages unless handled in UI. | Backend can serve cached user dashboards/history from DB even if ML worker restarts (`503`). |
| **Development Speed (MCA / Demo)** | **Fastest:** Zero boilerplate duplication; all 12 endpoints already exist in `ml-service`. | **Slower initially:** Requires duplicating DTOs, proxy controllers, and DB migrations before first demo. |

---

## 4. Verdict: Which Architecture Is Better?

### Recommendation by Project Stage

| Project Stage | Winner | Why It Is Better |
| :--- | :--- | :--- |
| **Stage 1: Current Repository / MCA Demo / Single-Household Evaluation** | **Option A+ (Next.js with Server Proxy/BFF → FastAPI ML Service)** | **Best choice right now.** All data (`hourly_consumption.csv`), evaluation metrics (`model_comparison.csv`, `random_forest_tuning.csv`), and the 23.8 MB tuned Random Forest model live inside `ml-service/`. Using Next.js `rewrites` (`/api/ml/:path*` → `http://127.0.0.1:8000/:path*`) eliminates CORS headaches, hides the internal FastAPI URL from the browser, adds zero extra servers, and keeps latency minimal. |
| **Stage 2: Production Smart-Meter / Multi-Household Platform (PDF Future Work)** | **Option B (Frontend → Dedicated `backend/` → `ml-service` FastAPI)** | **Required for real-world scale.** Once you add user accounts, multiple households, real-time MQTT/IoT meter ingestion, PostgreSQL time-series storage, alert notifications, and weather API enrichment (PDF Section V.C), putting those responsibilities into `backend/` keeps `ml-service/` small, stateless, independently scalable, and focused strictly on Python/scikit-learn inference. |

### Why You Should NEVER Put ML Inside Node.js Backend Directly
- Do **not** try to convert `random_forest_tuned.joblib` into Node.js or run `child_process.spawn("python", ...)` per request:
  - Spawning Python + loading a 23.8 MB scikit-learn joblib file per HTTP click takes **1–3+ seconds** per request and crashes under concurrency.
  - Keeping `ml-service` as a persistent FastAPI worker keeps the 250-tree Random Forest warm in RAM so inference takes **~5–15 ms**.

---

## 5. Practical Integration Blueprint (How to Connect Today vs. Later)

### Today (Stage 1 — Immediate Integration with `ml-service` FastAPI)
1. **Start ML Service (`ml-service/`):**
   ```powershell
   python -m uvicorn src.api.main:app --host 127.0.0.1 --port 8000
   ```
2. **Proxy cleanly inside `frontend/next.config.ts`** (recommended over hardcoding `http://127.0.0.1:8000` in client components):
   ```ts
   async rewrites() {
     return [
       {
         source: "/api/ml/:path*",
         destination: `${process.env.ML_SERVICE_URL ?? "http://127.0.0.1:8000"}/:path*`,
       },
     ];
   }
   ```
   - Browser calls `fetch("/api/ml/predict", ...)` → Next.js server forwards to FastAPI `:8000/predict`.
   - Zero CORS issues in production, clean environment swap when `backend/` is introduced!

### Tomorrow (Stage 2 — Introducing `backend/`)
1. **Move proxy target:** Point Frontend to `backend/` (`http://127.0.0.1:4000/api/*`).
2. **Backend responsibilities (`backend/`):**
   - Authenticate user/household and query last 24 hourly meter readings from PostgreSQL/TimescaleDB.
   - Fetch optional weather context (future feature expansion from research paper Section V.C.2).
   - Call `POST http://ml-service:8000/predict/from-history` internally.
   - Store prediction (`prediction_kw`, `confidence_band`, `timestamp`) in DB and trigger peak-load push/email alerts if `load_level === "peak"`.
3. **ML Service (`ml-service/`) stays unchanged:** Same FastAPI `/predict`, `/predict/from-history`, `/health`, `/model-info` contract!

---

## 6. Complete ML Service API Reference (`ml-service/src/api/`)

| Method | Endpoint | Purpose | Success Status |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Process liveness + `model_loaded` / `dataset_available` flags | `200` |
| `GET` | `/model-info` | Hyperparameters, 8 feature specs + importances, metrics, limitations | `200` |
| `POST` | `/predict` | Next-hour prediction from 8 engineered features | `200` / `422` / `503` |
| `POST` | `/predict/from-history` | Next-hour prediction from 24+ chronological hourly kW readings + timestamp | `200` / `422` / `503` |
| `POST` | `/predict/batch` | Batch next-hour prediction (1–500 rows) | `200` / `422` / `503` |
| `GET` | `/data/summary` | 34,589-hour stats, split boundaries, 24h diurnal & 7d weekly profiles | `200` / `503` |
| `GET` | `/data/hourly` | Paginated/date-filtered/downsampled historical hourly kW readings | `200` / `422` / `503` |
| `GET` | `/data/sample-window` | Real 24h window + 8 features + actual next-hour kW (`train`/`validation`/`test`) | `200` / `404` / `503` |
| `GET` | `/metrics/models` | Benchmark table: Persistence, Linear Regression, Original RF, Tuned RF | `200` / `503` |
| `GET` | `/metrics/tuning` | All 20 Random Forest hyperparameter trials + best selection | `200` / `503` |
| `GET` | `/metrics/predictions` | Paginated 5,185 held-out test actual vs. predicted & residuals | `200` / `503` |
| `GET` | `/metrics/feature-importance` | Gini MDI importance ranking from active Tuned Random Forest | `200` / `503` |
