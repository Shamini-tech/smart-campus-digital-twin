from datetime import date, timedelta

import pandas as pd
import plotly.express as px
import streamlit as st

from api_client import DATA_BANNER, api_get

st.set_page_config(page_title="Alerts", layout="wide")
st.title("Alerts")
st.caption(DATA_BANNER)

c1, c2, c3 = st.columns([1.4, 1.2, 1.6])
rng = c1.date_input("Period", value=(date(2017, 11, 1), date(2017, 11, 30)),
                    min_value=date(2016, 2, 1), max_value=date(2017, 12, 31))
if not isinstance(rng, tuple) or len(rng) != 2:
    st.info("Pick a start date and an end date.")
    st.stop()
demo = c2.toggle("Plant demo faults (synthetic)", value=True,
                 help="Injects fake faults so you can see the detector catch them. Only affects Nov-Dec 2017.")
start, end = rng

res = api_get("/anomalies", start=str(start), end=str(end + timedelta(days=1)), demo_faults=demo)
st.caption(res["note"])
df = pd.DataFrame(res["alerts"])
if df.empty:
    st.success("No alerts in this period.")
    st.stop()

if "injected" not in df:
    df["injected"] = "none"
df["time"] = pd.to_datetime(df["time"])
df["times_typical_error"] = pd.to_numeric(df["times_typical_error"], errors="coerce")
df["kind"] = df["kind"].replace({"deviation": "Off forecast", "flat_run": "Reading stuck", "stuck_sensor": "Reading stuck"})
df["origin"] = df["injected"].fillna("none").isin(["none", ""]).map(
    {True: "Not on a planted fault", False: "On a planted fault"})

buildings = sorted(df["building_id"].unique())
pick = c3.multiselect("Buildings", buildings, default=buildings)
df = df[df["building_id"].isin(pick)]
if df.empty:
    st.info("No alerts for the selected buildings.")
    st.stop()

m1, m2, m3 = st.columns(3)
m1.metric("Alerts", len(df))
m2.metric("On a planted fault", int((df["origin"] == "On a planted fault").sum()))
m3.metric("Not on a planted fault", int((df["origin"] == "Not on a planted fault").sum()))

fig = px.scatter(
    df, x="time", y="building_id", color="origin", size=df["times_typical_error"].fillna(1).clip(1, 30),
    color_discrete_map={"On a planted fault": "#E63E62", "Not on a planted fault": "#9FB0C7"},
    hover_data=["kind", "actual", "expected", "times_typical_error", "injected"],
    labels={"building_id": "Building", "time": "Time", "origin": ""},
)
fig.update_layout(template="plotly_dark", height=340, paper_bgcolor="rgba(0,0,0,0)",
                  plot_bgcolor="rgba(0,0,0,0)", margin=dict(l=10, r=10, t=10, b=10),
                  legend=dict(orientation="h", y=1.15))
st.plotly_chart(fig, use_container_width=True)

cols = ["time", "building_id", "kind", "actual", "expected", "times_typical_error"] + (["injected"] if demo else [])
st.dataframe(df.sort_values("times_typical_error", ascending=False)[cols].rename(columns={
    "time": "Time", "building_id": "Building", "kind": "Type", "actual": "Actual (kWh)",
    "expected": "Forecast (kWh)", "times_typical_error": "Times typical error", "injected": "Planted fault"}),
    use_container_width=True, hide_index=True)

st.info(
    "How to read this: an alert fires when a reading is at least 6 times the typical forecast error for that "
    "building and hour (holidays are given more slack), or when a meter repeats the same value for 6 hours. "
    "On clean data about 2% of building-hours raise a false alarm, mostly in the Library and Admin Block and "
    "around holidays. Alerts outside planted faults are possible false alarms or real oddities, not confirmed faults."
)