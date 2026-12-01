"""Where do the cleaned-history alerts on CLEAN data differ from the old ones?"""
import lightgbm as lgb
import pandas as pd

from anomaly.service import alerts_for_building
from forecasting.split import TEST_START


def main() -> None:
    import psycopg

    from config.settings import BASE_DIR
    from features.calendar_features import calendar_features, load_calendar
    from features.weather_client import load_site_weather
    from forecasting.data import load_meter_series
    from forecasting.features import term_categories
    from ingestion.db import get_dsn

    with psycopg.connect(get_dsn()) as conn:
        meters = load_meter_series(conn)
    weather = load_site_weather(BASE_DIR / "data" / "raw" / "weather.csv", "Fox")
    calendar = load_calendar(BASE_DIR / "data" / "academic_calendar.csv")
    terms = term_categories(calendar)
    models_dir = BASE_DIR / "models" / "saved"

    extra, only_old = [], 0
    for b in meters.columns:
        booster = lgb.Booster(model_file=str(models_dir / f"{b}_lgbm.txt"))
        y = meters[b].asfreq("h")
        old = alerts_for_building(b, y, y, weather, calendar, terms, booster, TEST_START, clean_history=False)
        new = alerts_for_building(b, y, y, weather, calendar, terms, booster, TEST_START, clean_history=True)
        extra.append(new[~new["time"].isin(set(old["time"]))])
        only_old += int((~old["time"].isin(set(new["time"]))).sum())
    ex = pd.concat(extra, ignore_index=True)
    print("alerts only in the new version:", len(ex), "   only in the old version:", only_old)
    print("\nby building:\n", ex["building_id"].value_counts().to_string())
    print("\nbusiest days:\n", ex["time"].dt.date.value_counts().head(10).to_string())
    print("\nby hour of day:\n", ex["time"].dt.hour.value_counts().sort_index().to_string())
    hol = calendar_features(pd.DatetimeIndex(ex["time"]), calendar)["is_holiday"].astype(float)
    print("\nshare on holiday or closure days:", round(float(hol.mean()), 2))
    print("share where actual is BELOW forecast:", round(float((ex["actual"] < ex["expected"]).mean()), 2))


if __name__ == "__main__":
    main()