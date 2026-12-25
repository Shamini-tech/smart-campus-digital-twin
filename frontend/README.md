# Smart Campus Twin: 3D web interface

A React + Three.js front end for the Smart Campus Energy Digital Twin. It reads everything from the FastAPI backend and shows the campus as a 3D scene.

Historical electricity data from the BDG2 dataset (Arizona, 2016-2017) is replayed through the pipeline. HVAC, lighting and occupancy are simulated. Nothing here controls real equipment.

## Pages

**Campus Twin**
- Pick a day (2017-11-01 to 2017-12-31) and press Play the day, or drag the hour slider.
- Roof colour shows actual load against the day-ahead forecast (blue is below, green is on forecast, red is above).
- Click a building, in the 3D view or the table, to see its latest simulated device status.
- The chart under the scene compares forecast (dashed) with actual (solid) for the whole campus.

**What-if**
- Choose a month and set three levers: setpoint change, HVAC reduction when empty, lighting reduction when empty.
- Presets: Setpoint +2 C, HVAC -80% when empty, Lighting -30% when empty, All three.
- Shows energy saved, share saved and CO2 avoided, per building and for the campus.
- Roofs are coloured by the share of energy saved.

**Alerts**
- Readings far outside the forecast, and meters stuck on one value.
- Optional planted test faults (synthetic) so the detector can be seen working.
- Click an alert to jump the 3D scene to that day and hour. Buildings with alerts get a red beacon.

## Run it

Start the backend first. In the project root:

    docker compose up -d
    python -m uvicorn api.main:app --port 8000

Then, in a second terminal:

    cd frontend
    npm install
    npm run dev

Open http://localhost:5173. The front end expects the API at http://127.0.0.1:8000.

The first Alerts request after the API starts is slow (it loads the models and cleans the history). Later requests are cached.

## Stack

- React, TypeScript, Vite
- three, @react-three/fiber, @react-three/drei
- Charts and icons are inline SVG (no chart or icon library)

## Honest caveats

- Historical data, not live. The data is replayed as if live.
- HVAC, lighting and occupancy are simulated. The device status card shows the latest simulated reading, not the selected hour.
- Forecasts assume a perfect weather forecast (observed weather is used).
- The forecast test period is Nov-Dec 2017; the model never saw it.
- What-if results rest on stated assumptions (about 5% HVAC saving per degree, capped at 30%). They are estimates, not measurements.
- Floors, windows and rooftop fans are stylised decoration, not the real buildings.
- Planted test faults are synthetic.

## Source layout

- api.ts: API types and fetch helpers
- layout.ts: building positions and colour scale
- levels.ts: actual vs forecast per hour
- useForecasts.ts: forecast loading and cache
- Scene.tsx: the 3D campus
- Icon.tsx: inline SVG icons
- TimeBar.tsx: forecast vs actual chart and hour slider
- CampusPage.tsx, WhatIfPage.tsx, AlertsPage.tsx: the three pages
- App.tsx: layout and navigation