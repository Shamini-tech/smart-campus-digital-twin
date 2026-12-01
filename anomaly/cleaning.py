"""Forecast with fault-contaminated history cleaned out, one day at a time."""
from __future__ import annotations

import numpy as np
import pandas as pd

from anomaly.detectors import flat_run_flags, residual_flags
from features.calendar_features import calendar_features
from forecasting.features import build_features


def cleaned_forecast(observed_y, weather, calendar, terms, booster, scale, start, end=None,
                     k=6.0, holiday_factor=2.0, min_flat=6, lookback_days=30, max_run=3, clean_k=20.0):
    """Day-ahead forecasts where readings already flagged as faults are replaced by the forecast.

    A spike would otherwise leak into the next day's and next week's forecast (the models use
    lags of 24 h and more) and raise "echo" alerts. Each day is forecast only from history that
    has already been cleaned, so the result is still a causal day-ahead forecast.
    """
    y = observed_y.copy()
    t0 = (pd.Timestamp(start) - pd.Timedelta(days=lookback_days)).normalize()
    last = pd.Timestamp(end) if end is not None else observed_y.index[-1] + pd.Timedelta(hours=1)
    t1 = last.ceil("D")
    obs = observed_y.loc[t0:t1].dropna()
    stuck = pd.Series(flat_run_flags(obs, min_flat).to_numpy(), index=obs.index)
    stuck = stuck.reindex(y.index, fill_value=False).astype(bool)
    parts = []
    for day in pd.date_range(t0, t1 - pd.Timedelta(days=1), freq="D"):
        hi = day + pd.Timedelta(hours=23)
        seg = y.loc[day - pd.Timedelta(days=8):hi]
        if seg.empty:
            continue
        X = build_features(seg, weather, calendar, terms)
        fc = pd.Series(booster.predict(X), index=X.index).loc[day:hi]
        if fc.empty:
            continue
        act = observed_y.reindex(fc.index)
        ok = (act.notna() & fc.notna()).to_numpy()
        bad = pd.Series(False, index=fc.index)
        if ok.any():
            hol = calendar_features(fc.index[ok], calendar)["is_holiday"].astype(float)
            mult = 1.0 + (holiday_factor - 1.0) * hol
            flags = residual_flags(act[ok], fc[ok], scale, clean_k, multiplier=mult)
            bad.iloc[np.flatnonzero(ok)] = flags.to_numpy()
        # only short, isolated deviations are treated as faults; a long run is a real change in behaviour
        run_id = (bad != bad.shift()).cumsum()
        bad = bad & (bad.groupby(run_id).transform("sum") <= max_run)
        bad = bad | stuck.reindex(fc.index, fill_value=False)
        y.loc[fc.index[bad.to_numpy()]] = fc[bad]
        parts.append(fc)
    return pd.concat(parts) if parts else pd.Series(dtype=float)