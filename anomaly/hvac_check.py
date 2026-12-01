"""Score the overnight-HVAC detector on simulated readings with planted faults.

HVAC readings are simulated and the faults are planted by our own injector, so this shows the
rule works end to end. It is not evidence about real buildings.
Run: python -m anomaly.hvac_check
"""
import pandas as pd

from anomaly.hvac_overnight import NIGHT_START, night_thresholds, overnight_flags
from simulator.fault_injector import inject_faults


def nights(df: pd.DataFrame, mask) -> set:
    sub = df[mask]
    key = (sub["timestamp"] - pd.Timedelta(hours=NIGHT_START)).dt.normalize()
    return set(zip(sub["device_id"], key))


def main(n_ac: int = 20, seed: int = 42) -> None:
    from config.settings import BASE_DIR, get_settings
    from features.calendar_features import load_calendar
    from features.weather_client import load_site_weather
    from simulator.profile_loader import load_profiles
    from simulator.sensor_simulator import simulate_readings
    from twin.entities import Campus

    campus = Campus.from_yaml(get_settings().campus_model_path)
    values, statuses = load_profiles()
    weather = load_site_weather(BASE_DIR / "data" / "raw" / "weather.csv", "Fox")
    calendar = load_calendar(BASE_DIR / "data" / "academic_calendar.csv")
    clean = simulate_readings(campus, values, statuses, weather, calendar, "2016-10-01", "2016-11-30")

    cut = pd.Timestamp("2016-11-01")
    baseline = clean[clean["timestamp"] < cut]
    test = clean[clean["timestamp"] >= cut].reset_index(drop=True)
    thr = night_thresholds(baseline)
    print("HVAC units:", len(thr), "  threshold range:", round(float(thr.min()), 2), "to", round(float(thr.max()), 2))

    faulty = inject_faults(test, seed=seed, n_ac=n_ac, n_stuck=0, n_spikes=0)
    f_flags = overnight_flags(faulty, thr)
    c_flags = overnight_flags(test, thr)

    hv_f = faulty["device_type"] == "hvac"
    planted = nights(faulty, faulty["fault_label"] == "ac_overnight")
    found = nights(faulty, f_flags)
    false_clean = nights(test, c_flags)
    total = len(nights(test, test["device_type"] == "hvac"))
    print("planted overnight faults (unit-nights):", len(planted))
    print("caught:", len(planted & found), "  missed:", len(planted - found))
    print("flagged unit-nights on CLEAN data:", len(false_clean), "of", total)
    print("extra flagged nights on faulty data (not planted):", len(found - planted))


if __name__ == "__main__":
    main()