import { useEffect, useState } from "react";
import "./App.css";
import { campusName, fetchTwinState, type TwinState } from "./api";
import { CampusPage } from "./CampusPage";
import { AlertsPage } from "./AlertsPage";
import { Icon, type IconName } from "./Icon";

type Page = "campus" | "whatif" | "alerts";
const NAV: { id: Page; label: string; icon: IconName }[] = [
  { id: "campus", label: "Campus Twin", icon: "campus" },
  { id: "whatif", label: "What-if", icon: "sliders" },
  { id: "alerts", label: "Alerts", icon: "alert" },
];

function Soon({ title, text }: { title: string; text: string }) {
  return (
    <header className="page-head">
      <h1>{title}</h1>
      <p>{text}</p>
      <p className="notice">This page is being rebuilt in 3D next. The Streamlit version still has it.</p>
    </header>
  );
}

export default function App() {
  const [state, setState] = useState<TwinState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState<Page>("campus");

  useEffect(() => {
    fetchTwinState()
      .then(setState)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  if (error) {
    return (
      <div className="center">
        <h1>Campus Twin</h1>
        <p className="notice">{error}</p>
      </div>
    );
  }
  if (!state) {
    return (
      <div className="center">
        <p className="fine">Loading the campus...</p>
      </div>
    );
  }

  return (
    <div className="shell">
      <nav className="side" aria-label="Pages">
        <div className="brand">Smart Campus Twin</div>
        <div className="brand-sub">{campusName(state)}</div>
        <div className="nav">
          {NAV.map((n) => (
            <button key={n.id} aria-current={page === n.id ? "page" : undefined} onClick={() => setPage(n.id)}>
              <Icon name={n.icon} size={18} />
              <span>{n.label}</span>
            </button>
          ))}
        </div>
        <p className="side-note">Arizona (BDG2) data, 2016-2017, replayed as if live. HVAC, lighting and occupancy are simulated.</p>
      </nav>
      <main className="main">
        {page === "campus" && <CampusPage state={state} />}
        {page === "whatif" && <Soon title="What if the campus ran differently?" text="Raise the cooling setpoint or cut HVAC and lighting in empty buildings, and see the energy and CO2 saved." />}
        {page === "alerts" && <AlertsPage state={state} />}
      </main>
    </div>
  );
}