"""Cleaning the history removes echo alerts (a spike leaking into the next day's forecast)."""
import numpy as np
import pandas as pd

from anomaly import cleaning, service


class FakeBooster:
    def predict(self, X):
        return X["lag24"].to_numpy()  # "forecast = yesterday's reading"


def _fake_features(y, weather, calendar, terms):
    return pd.DataFrame({"lag24": y.shift(24)}, index=y.index)


def _calendar(days=60):
    d = pd.date_range("2017-10-01", periods=days, freq="D")
    return pd.DataFrame({"is_weekend": False, "is_holiday": False, "is_class_day": True,
                         "is_finals_week": False, "term": "fall"}, index=d)


def test_cleaning_removes_echo_alert(monkeypatch):
    monkeypatch.setattr(service, "build_features", _fake_features)
    monkeypatch.setattr(cleaning, "build_features", _fake_features)
    idx = pd.date_range("2017-11-01", periods=24 * 12, freq="h")
    y = pd.Series(100.0 + (np.arange(len(idx)) % 5), index=idx)
    y.iloc[100] = 1000.0
    scale = pd.Series(2.0, index=range(24))
    args = ("B", y, y, None, _calendar(), None, FakeBooster(), "2017-11-04")
    spike = idx[100]
    old = service.alerts_for_building(*args, scale=scale, clean_history=False)
    new = service.alerts_for_building(*args, scale=scale, clean_history=True)
    assert set(old["time"]) == {spike, spike + pd.Timedelta(hours=24)}  # spike plus its echo
    assert set(new["time"]) == {spike}                                  # echo gone, spike kept