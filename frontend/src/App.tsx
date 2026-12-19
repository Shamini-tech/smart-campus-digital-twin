import { useEffect, useState } from "react";
import { API_URL, fetchTwinState, type TwinState } from "./api";
import { Panel } from "./Panel";
import { Scene } from "./Scene";
import "./App.css";

export default function App() {
  const [state, setState] = useState<TwinState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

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
  return (
    <div className="app">
      <main className="stage">
        <header className="head">
          <h1>Campus Twin</h1>
          <p>Fox site, simulated twin. Live view.</p>
        </header>
        <Scene buildings={state.buildings} selected={selected} onSelect={setSelected} />
        <div className="legend">
          Roof colour: load compared with the busiest building
          <div className="bar" />
          <div className="ends"><span>Lower</span><span>Higher</span></div>
        </div>
      </main>
      <Panel campus={state.campus} buildings={state.buildings} selected={building} />
    </div>
  );
}