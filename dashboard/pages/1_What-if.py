import pandas as pd
import plotly.graph_objects as go
import streamlit as st

from api_client import DATA_BANNER, api_get

st.set_page_config(page_title="What-if", layout="wide")
st.title("What if the campus ran differently?")
st.caption(DATA_BANNER)

months = [str(m) for m in pd.period_range("2016-02", "2017-12", freq="M")]
left, right = st.columns([1, 2])
with left:
    month = st.selectbox("Month to replay", months, index=months.index("2017-07"))
    setpoint = st.slider("Raise the cooling setpoint (degrees C)", 0.0, 6.0, 2.0, 0.5)
    hvac_empty = st.slider("Cut HVAC when a building is nearly empty", 0, 100, 80, 5, format="%d%%")
    lighting = st.slider("Cut lighting when a building is nearly empty", 0, 100, 30, 5, format="%d%%")

start = pd.Period(month).start_time
end = pd.Period(month).end_time.normalize()
res = api_get(
    "/whatif", start=str(start.date()), end=str(end.date()),
    setpoint_delta_c=setpoint, hvac_empty_reduction=hvac_empty / 100, lighting_reduction=lighting / 100,
)
factor = api_get("/carbon/factor")

rows = res["results"]
campus = next(r for r in rows if r["building"] == "CAMPUS")
per_building = [r for r in rows if r["building"] != "CAMPUS"]

with right:
    m1, m2, m3 = st.columns(3)
    m1.metric("Energy saved", f"{campus['saved_kwh']:,} kWh")
    m2.metric("Share of campus use", f"{campus['saved_pct']}%")
    m3.metric("CO2 avoided", f"{campus['co2_saved_kg'] / 1000:,.1f} tonnes")
    fig = go.Figure()
    fig.add_bar(name="As it ran", x=[r["building"] for r in per_building],
                y=[r["baseline_kwh"] for r in per_building], marker_color="#A7B3C0")
    fig.add_bar(name="With these measures", x=[r["building"] for r in per_building],
                y=[r["baseline_kwh"] - r["saved_kwh"] for r in per_building], marker_color="#3CC4B0")
    fig.update_layout(template="plotly_dark", barmode="group", height=360,
                      paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)",
                      yaxis_title="kWh in the month", margin=dict(l=10, r=10, t=10, b=10),
                      legend=dict(orientation="h", y=1.12))
    st.plotly_chart(fig, use_container_width=True)

st.dataframe(pd.DataFrame(per_building + [campus]).rename(columns={
    "building": "Building", "baseline_kwh": "As it ran (kWh)", "saved_kwh": "Saved (kWh)",
    "saved_pct": "Saved (%)", "co2_saved_kg": "CO2 avoided (kg)"}), use_container_width=True, hide_index=True)

if any(r["building"] == "B03" and r["saved_kwh"] == 0 for r in per_building):
    st.caption("B03 Hostel shows no saving because the campus model gives it no air-conditioning devices. "
               "It is the largest consumer, so this is a limit of the model, not a finding.")
st.info(
    f"These savings are assumptions, not measurements. Each degree of setpoint raise is assumed to cut HVAC "
    f"use by {res['saving_per_c_assumed']:.0%} (capped at 30%). They act on a simulated HVAC and lighting "
    f"split of the historical meter. CO2 uses {factor['kg_co2_per_kwh']} kg per kWh "
    f"({factor['source']}). Nothing here controls real equipment."
)