"""Measure echo alerts: alerts caused by planted faults leaking into later forecasts.

Runs the alert service on clean data and on data with planted faults, with and without
cleaning the history, and compares the two.
"""
import lightgbm as lgb
import pandas as pd

from anomaly.evaluate import inject_into_meters
from anomaly.service import alerts_for_building
from forecasting.split import TEST_START


def run(meters, labels, faulty, weather, calendar, terms, models_dir, clean_history):
    tot = dict(clean_alerts=0, faulty_alerts=0, on_planted=0, echo=0,
               spikes=0, spikes_hit=0, runs=0, runs_hit=0)
    for b in meters.columns:
        booster = lgb.Booster(model_file=str(models_dir / f"{b}_lgbm.txt"))
        y, yf = meters[b].asfreq("h"), faulty[b].asfreq("h")
        a0 = alerts_for_building(b, y, y, weather, calendar, terms, booster, TEST_START, clean_history=clean_history)
        a1 = alerts_for_building(b, y, yf, weather, calendar, terms, booster, TEST_START, clean_history=clean_history)
        lab = labels[b]
        t0, t1 = set(a0["time"]), set(a1["time"])
        planted = set(lab.index[lab != "none"])
        tot["clean_alerts"] += len(t0)
        tot["faulty_alerts"] += len(t1)
        tot["on_planted"] += len(t1 & planted)
        tot["echo"] += len((t1 - planted) - t0)
        spikes = set(lab.index[lab == "spike"])
        tot["spikes"] += len(spikes)
        tot["spikes_hit"] += len(spikes & t1)
        stuck = lab == "stuck_meter"
        run_id = (stuck != stuck.shift()).cumsum()[stuck]
        for _, ts in lab.index.to_series()[stuck].groupby(run_id):
            tot["runs"] += 1
            tot["runs_hit"] += bool(set(ts) & t1)
    return tot


def main() -> None:
    import psycopg

    from config.settings import BASE_DIR
    from features.calendar_features import load_calendar
    from features.weather_client import load_site_weather
    from forecasting.data import load_meter_series
    from forecasting.features import term_categories
    from ingestion.db import get_dsn

    with psycopg.connect(get_dsn()) as conn:
        meters = load_meter_series(conn)
    weather = load_site_weather(BASE_DIR / "data" / "raw" / "weather.csv", "Fox")
    calendar = load_calendar(BASE_DIR / "data" / "academic_calendar.csv")
    terms = term_categories(calendar)
    faulty, labels = inject_into_meters(meters, TEST_START, 42, n_stuck=10, n_spikes=40, stuck_hours=12)
    models_dir = BASE_DIR / "models" / "saved"
    rows = {}
    for name, flag in [("old (history not cleaned)", False), ("new (history cleaned)", True)]:
        rows[name] = run(meters, labels, faulty, weather, calendar, terms, models_dir, flag)
    df = pd.DataFrame(rows).T
    df["spike_recall"] = (df["spikes_hit"] / df["spikes"]).round(3)
    df["stuck_runs_found"] = df["runs_hit"].astype(int).astype(str) + "/" + df["runs"].astype(int).astype(str)
    print(df[["clean_alerts", "faulty_alerts", "on_planted", "echo", "spike_recall", "stuck_runs_found"]].to_string())


if __name__ == "__main__":
    main()