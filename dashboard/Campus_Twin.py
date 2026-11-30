import json
from datetime import date, timedelta
from pathlib import Path

import pandas as pd
import streamlit as st

from api_client import DATA_BANNER, api_get

st.set_page_config(page_title="Smart Campus Twin", layout="wide")
st.title("Smart Campus Twin")
st.caption(DATA_BANNER)

c1, c2, _ = st.columns([1, 1.3, 2])
day = c1.date_input("Day to replay", value=date(2017, 11, 15),
                    min_value=date(2016, 2, 1), max_value=date(2017, 12, 31))
demo = True  # faults are always planted for Nov-Dec 2017 and labelled synthetic in the caption

twin = api_get("/twin/state")
anoms = api_get("/anomalies", start=str(day), end=str(day + timedelta(days=1)), demo_faults=demo)

buildings, period, strongest = [], "", (0.0, 14)
for b in twin["buildings"]:
    f = api_get(f"/forecast/{b['building_id']}", date=str(day), demo_faults=demo)
    period = f["period"]
    fc, ac = [None] * 24, [None] * 24
    for r in f["hours"]:
        hr = pd.Timestamp(r["time"]).hour
        fc[hr], ac[hr] = r["forecast_kwh"], r["actual_kwh"]
    alerts = {}
    for a in anoms["alerts"]:
        if a["building_id"] != b["building_id"]:
            continue
        hr = pd.Timestamp(a["time"]).hour
        x = a.get("times_typical_error")
        x = float(x) if isinstance(x, (int, float)) else 0.0
        if hr not in alerts or x > alerts[hr]["x"]:
            alerts[hr] = {"kind": a["kind"], "x": x, "injected": a.get("injected", "")}
        if x > strongest[0]:
            strongest = (x, hr)
    buildings.append({"id": b["building_id"], "name": b["name"], "type": b["type"],
                      "forecast": fc, "actual": ac, "alerts": alerts})

in_sample = "NOT a fair score" in period
data = {"date": str(day), "period": period, "in_sample": in_sample,
        "start_hour": strongest[1], "buildings": buildings}
html = (Path(__file__).parent / "scene.html").read_text(encoding="utf-8").replace("__DATA__", json.dumps(data))

if in_sample:
    st.warning("This day was used to train the model, so the forecast fits it unrealistically well. "
               "Pick a day from Nov-Dec 2017 for a fair comparison.")


def show_html(markup: str, height: int) -> None:
    if hasattr(st, "iframe"):
        try:
            st.iframe(markup, height=height)
            return
        except Exception:
            pass
    import streamlit.components.v1 as components
    components.html(markup, height=height, scrolling=False)


show_html(html, 1100)
st.caption("Block height is scaled per building, so compare each block with its own dashed outline, "
           "not with other buildings. Block layout is schematic, not the real campus map. "
           "In Nov-Dec 2017 the alerts and out-of-forecast blocks include faults planted for this demo (synthetic).")

with st.expander("Latest reading in the database (twin state)"):
    df = pd.DataFrame(twin["buildings"]).rename(columns={
        "occupancy": "people (simulated)", "energy_kwh": "kWh last hour", "hvac_kwh": "HVAC kWh (simulated)"})
    st.dataframe(df[["building_id", "name", "as_of", "kWh last hour", "people (simulated)",
                     "HVAC kWh (simulated)", "devices_reporting", "devices_expected", "data_quality"]],
                 use_container_width=True)