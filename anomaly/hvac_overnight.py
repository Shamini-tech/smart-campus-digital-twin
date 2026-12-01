"""Detect HVAC units left running overnight.

Works on long-format readings (timestamp, device_id, device_type, value). Each unit is
compared with its own clean history, so a unit that normally runs at night is not flagged.
"""
from __future__ import annotations

import pandas as pd

NIGHT_START, NIGHT_END = 22, 6


def is_night(ts: pd.Series) -> pd.Series:
    hour = ts.dt.hour
    return (hour >= NIGHT_START) | (hour < NIGHT_END)


def night_thresholds(baseline: pd.DataFrame, q: float = 0.99, margin: float = 1.1,
                     floor_frac: float = 0.3) -> pd.Series:
    """Per-unit level that a night reading must exceed to count as 'left on'."""
    hv = baseline[baseline["device_type"] == "hvac"]
    peak = hv.groupby("device_id")["value"].max()
    usual = hv[is_night(hv["timestamp"])].groupby("device_id")["value"].quantile(q)
    usual = usual.reindex(peak.index).fillna(0.0) * margin
    return pd.concat([usual, peak * floor_frac], axis=1).max(axis=1)


def overnight_flags(readings: pd.DataFrame, thresholds: pd.Series, min_hours: int = 4) -> pd.Series:
    """True for HVAC readings inside a run of >= min_hours consecutive night hours above threshold."""
    flags = pd.Series(False, index=readings.index)
    hv = readings[readings["device_type"] == "hvac"].sort_values(["device_id", "timestamp"])
    thr = hv["device_id"].map(thresholds)
    over = (is_night(hv["timestamp"]) & (hv["value"] > thr) & thr.notna()).astype(bool)
    new_run = (over != over.shift()) | (hv["device_id"] != hv["device_id"].shift())
    run_id = new_run.cumsum()
    length = over.astype(int).groupby(run_id).transform("sum")
    flagged = over & (length >= min_hours)
    flags.loc[flagged[flagged].index] = True
    return flags