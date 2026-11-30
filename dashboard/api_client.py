"""Small helper so every dashboard page talks to the API the same way."""
import os

import requests
import streamlit as st

API_URL = os.getenv("API_URL", "http://127.0.0.1:8000")

DATA_BANNER = (
    "Historical electricity data from the BDG2 dataset (Arizona, 2016-2017) replayed through "
    "the pipeline. HVAC, lighting and occupancy are SIMULATED. Nothing here controls real equipment."
)


@st.cache_data(ttl=60, show_spinner="Loading from the API...")
def _fetch(path: str, params: tuple):
    r = requests.get(f"{API_URL}{path}", params=dict(params), timeout=180)
    r.raise_for_status()
    return r.json()


def api_get(path: str, **params):
    """GET from the API; show a friendly message and stop the page if it fails."""
    try:
        return _fetch(path, tuple(sorted(params.items())))
    except Exception as exc:
        st.error(
            f"Could not load {path} from {API_URL}. Is the API running "
            f"(`uvicorn api.main:app`) and the database up? Details: {exc}"
        )
        st.stop()