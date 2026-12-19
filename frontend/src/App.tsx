import { useEffect, useRef, useState } from "react";
import { API_URL, fetchForecast, fetchTwinState, type ForecastDay, type ForecastHour, type TwinState } from "./api";
import type { Level } from "./layout";
import { Panel } from "./Panel";
import { Scene } from "./Scene";
import { TimeBar } from "./TimeBar";
import "./App.css";

export default function App() {
  const [state, setState] = useState<TwinState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [date, setDate] = useState("2017-12-15");
  const [hour, setHour] = useState(11);
  const [days, setDays] = useState<Record<string, ForecastDay>>({});
  const [loading, setLoading] = useState(false);
  const [fcError, setFcError] = useState<string | null>(null);
  const cache = useRef(new Map<string, Record<string, ForecastDay>>());
  const ids = state ? state.buildings.map((b) => b.building_id).join(",") : "";

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetchTwinState()
        .then((s) => {
          if (alive) {
            setState(s);
            setError(null);
          }
        })
        .catch((e: Error) => {
          if (alive) setError(e.message);
        });
    load();
    const id = window.setInterval(load, 30000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!ids) return;
    const key = `${date}|${ids}`;
    const hit = cache.current.get(key);
    if (hit) {
      setDays(hit);
      setFcError(null);
      return;
    }
    let alive = true;
    setLoading(true);
    setFcError(null);
    Promise.all(ids.split(",").map((id) => fetchForecast(id, date)))
      .then((list) => {
        const m: Record<string, ForecastDay> = {};
        list.forEach((d) => {
          m[d.building_id] = d;
        });
        cache.current.set(key, m);
        if (alive) setDays(m);
      })
      .catch((e: Error) => {
        if (alive) {
          setDays({});
          setFcError(e.message);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [ids, date]);

  if (!state) {
    return (
      <div className="msg">
        {error ? (
          <p>
            {error}.<br />
            Start it with <code>python -m uvicorn api.main:app --port 8000</code> and reload this page.
            <br />
            It also needs the database running: <code>docker compose up -d</code>.
          </p>
        ) : (
          <p>Loading the campus from {API_URL}...</p>
        )}
      </div>
    );
  }

  const building = state.buildings.find((b) => b.building_id === selected) ?? null;
  const levels: Record<string, Level> = {};
  for (const b of state.buildings) {
    const h = days[b.building_id]?.hours[hour];
    levels[b.building_id] = { actual: h?.actual_kwh ?? null, forecast: h?.forecast_kwh ?? null };
  }
  const chosen = building ? [building.building_id] : state.buildings.map((b) => b.building_id);
  const series = (pick: (h: ForecastHour) => number | null): (number | null)[] =>
    Array.from({ length: 24 }, (_, i) => {
      let sum = 0;
      for (const id of chosen) {
        const h = days[id]?.hours[i];
        const v = h ? pick(h) : null;
        if (v === null) return null;
        sum += v;
      }
      return sum;
    });
  const first = state.buildings[0];
  const period = first ? (days[first.building_id]?.period ?? "") : "";

  return (
    <div className="app">
      <main className="stage">
        <div className="view">
          <header className="head">
            <h1>Campus Twin</h1>
            <p>Fox site, simulated twin. Forecast against actual.</p>
          </header>
          <Scene buildings={state.buildings} levels={levels} selected={selected} onSelect={setSelected} />
          <div className="legend">
            Roof colour: actual load compared with the forecast
            <div className="bar" />
            <div className="ends"><span>Below</span><span>On forecast</span><span>Above</span></div>
          </div>
        </div>
        <TimeBar
          title={building ? building.name : "Whole campus"}
          forecast={series((h) => h.forecast_kwh)}
          actual={series((h) => h.actual_kwh)}
          hour={hour}
          date={date}
          loading={loading}
          error={fcError}
          period={period}
          onHour={setHour}
          onDate={setDate}
        />
      </main>
      <Panel campus={state.campus} buildings={state.buildings} selected={building} levels={levels} hour={hour} date={date} />
    </div>
  );
}