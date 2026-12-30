# AI Digital Twin for Smart Campus Energy Optimization

A digital twin of a five-building campus that replays building energy data through a live pipeline, forecasts day-ahead demand, flags anomalies, and lets you test energy-saving measures in simulation, with the CO2 they would avoid.

![3D campus twin: roof colour shows actual load against the forecast](docs/images/frontend-campus.png)

> **Read this first.** The electricity data is historical data from an Arizona university (BDG2 dataset, 2016-2017), replayed as if it were a live campus. It is not data from an Indian campus. HVAC, lighting and occupancy are simulated. Nothing in this project controls real equipment.

## What it does

- **Live pipeline.** A simulator publishes readings over MQTT, an ingestion service validates and stores them in TimescaleDB, and a FastAPI service exposes the current state of every building (the "twin").
- **Day-ahead forecasting.** One LightGBM model per building, using only information available a day ahead (lags of 24 hours or more, calendar, weather).
- **Anomaly detection.** Flags readings far outside the forecast (relative to each building's typical error for that hour) and meters stuck on one value.
- **What-if scenarios.** Raise the cooling setpoint, cut HVAC or lighting when a building is nearly empty, and see energy and CO2 saved per building.
- **Dashboard.** A React and Three.js 3D interface (the main front end) and the original Streamlit app, each with a campus view, a what-if page and an alerts page.

## Architecture

```mermaid
flowchart LR
  A[Simulator: BDG2 history plus simulated HVAC and occupancy] -->|MQTT| B[Mosquitto broker]
  B --> C[Ingestion: parse and validate]
  C --> D[(TimescaleDB)]
  D --> E[FastAPI: twin state, forecast, alerts, what-if]
  M[LightGBM day-ahead models] --> E
  E --> F[Streamlit dashboard]
  E --> G[React and Three.js 3D frontend]
```

## 3D web interface

A React and Three.js front end shows the campus as a 3D scene, with three pages: Campus Twin (actual vs forecast by hour), What-if (energy and CO2 savings) and Alerts (anomalies and stuck meters). It reads everything from the FastAPI backend. See [frontend/README.md](frontend/README.md) for how to run it.

![What-if page](docs/images/frontend-whatif.png)

![Alerts page](docs/images/frontend-alerts.png)

## Results and honest caveats

**Forecasting.** Evaluated chronologically: train before September 2017, validation September-October, test November-December 2017. On the test window the LightGBM models cut WAPE (weighted absolute percentage error) by 14-36% relative to the best seasonal-naive baseline, depending on the building (for example 0.083 against 0.130 for the Academic Block). Details and experiments are in [docs/forecasting_results.md](docs/forecasting_results.md). Caveats: weather is observed rather than forecast, so scores assume a perfect weather forecast; days around holidays and the Library remain the weakest cases.

**Anomaly detection.** Evaluated on synthetic faults injected into the test window, with the fault labels never used by the model: about 95% of spikes and 100% of stuck meters were caught, with about 2.2% false alarms on clean data (mostly in the Library and Admin Block, and around holidays). Because the faults are planted by the same project, this shows the detector works as designed, not how it would do on real faults. A planted spike also distorts the next day's forecast (the models use yesterday's reading), which can raise an extra alert a day or a week later; the B04 alert on 15 Nov 2017 is such an echo of the spike planted the day before.

**What-if and carbon.** On July 2017 load, all three measures together save about 4.3% of campus energy (roughly 23,800 kWh, 16 tonnes of CO2). These savings are **assumptions** (5% HVAC saving per degree of setpoint raise, capped at 30%; HVAC and lighting cuts when a building is under 25% occupied) applied to a **simulated** HVAC and lighting split of the real meter. The hostel shows no saving because the campus model gives it no air-conditioning devices, and it is the largest consumer, so this is a limit of the model, not a finding. The CO2 factor is 0.675 kg per kWh, the all-India weighted average from the CEA CO2 Baseline Database v22.0 (FY2025-26, published August 2026). It is a national average, not a measurement for any campus.

## Run it locally

Requires Python 3.11 and Docker Desktop.

**1. Set up and prepare the data**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

python scripts/download_datasets.py        # BDG2 files, about 195 MB
python scripts/build_academic_calendar.py  # holidays and term dates
python -m features.cleaning                # creates the cleaned electricity data
```

**2. Start the broker, the database and the subscriber**

```powershell
docker compose up -d                       # Mosquitto and TimescaleDB
python -m ingestion.subscriber             # leave this running
```

**3. In a second terminal, replay two years of readings (run once)**

```powershell
.\.venv\Scripts\Activate.ps1
python -m simulator.run_simulator --start 2016-01-01 --end 2017-12-31 --delay 0
```

This publishes about 491,000 readings and can take 15 minutes or more. When the subscriber's "stored so far" count stops rising, stop it with Ctrl+C.

**4. Train the models and start the app**

```powershell
python -m forecasting.train_lgbm           # trains one model per building
uvicorn api.main:app                       # API at http://127.0.0.1:8000/docs
```

Then, in another terminal (with the virtual environment activated):

```powershell
streamlit run dashboard/Campus_Twin.py     # dashboard at http://localhost:8501
python -m pytest -q                        # 89 tests
```

The default database settings match `docker-compose.yml`, so no `.env` file is needed. For the 3D interface, see [frontend/README.md](frontend/README.md).

Command-line demos: `python -m anomaly.service` (alerts on planted faults) and `python -m optimizer.scenarios` (what-if summary).

## Project layout

| Folder | Purpose |
|---|---|
| `simulator/` | Publishes readings over MQTT; occupancy model and fault injector |
| `ingestion/` | MQTT subscriber, message parser, database writer |
| `database/` | TimescaleDB schema |
| `twin/` | Campus model and twin state |
| `features/` | Data quality, cleaning, calendar and weather features |
| `forecasting/` | Baselines, LightGBM training, error analysis |
| `anomaly/` | Residual and stuck-meter detectors, alert service, evaluation |
| `optimizer/` | What-if scenarios and carbon factor |
| `api/` | FastAPI endpoints |
| `dashboard/` | Streamlit app |
| `docs/` | Decisions, results and screenshots |

Design decisions and their reasons are recorded in [docs/decisions.md](docs/decisions.md).

## Data credits

Electricity and weather data come from the Building Data Genome Project 2 (BDG2), site "Fox": Miller, C., Kathirgamanathan, A., Picchetti, B. et al. *The Building Data Genome Project 2, energy meter data from the ASHRAE Great Energy Predictor III competition.* Scientific Data 7, 368 (2020). Dataset: https://github.com/buds-lab/building-data-genome-project-2. Check the dataset's repository for its license before reusing the data.

## Not done yet

A day-before-holiday forecast feature and a one-command full-stack Docker setup.

**Author:** Shamini S ([GitHub](https://github.com/Shamini-tech) | [LinkedIn](https://www.linkedin.com/in/shamini-senthilkumar-043032291))