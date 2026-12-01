import pandas as pd

from anomaly.hvac_overnight import night_thresholds, overnight_flags


def _readings(days=10, burst=None):
    ts = pd.date_range("2017-01-01", periods=24 * days, freq="h")
    val = [10.0 if 8 <= t.hour < 20 else 1.0 for t in ts]
    df = pd.DataFrame({"timestamp": ts, "device_id": "H1", "device_type": "hvac", "value": val})
    if burst is not None:
        start, hours = burst
        s = pd.Timestamp(start)
        m = (df["timestamp"] >= s) & (df["timestamp"] < s + pd.Timedelta(hours=hours))
        df.loc[m, "value"] = 7.0
    return df


def test_clean_nights_are_not_flagged():
    base = _readings()
    thr = night_thresholds(base)
    assert not overnight_flags(base, thr).any()


def test_unit_left_on_all_night_is_flagged():
    thr = night_thresholds(_readings())
    faulty = _readings(burst=("2017-01-05 22:00", 8))
    flags = overnight_flags(faulty, thr)
    assert int(flags.sum()) == 8
    hours = faulty.loc[flags, "timestamp"].dt.hour
    assert ((hours >= 22) | (hours < 6)).all()


def test_short_late_burst_is_not_flagged():
    thr = night_thresholds(_readings())
    faulty = _readings(burst=("2017-01-05 22:00", 2))
    assert not overnight_flags(faulty, thr).any()