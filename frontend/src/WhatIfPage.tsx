import { useEffect, useMemo, useRef, useState } from "react";
import { Scene } from "./Scene";
import { Icon } from "./Icon";
import {
  bId, bName, buildingsOf, fetchCarbon, fetchWhatIf,
  type CarbonFactor, type TwinState, type WhatIfResult, type WhatIfRow,
} from "./api";

const n0 = (v: number) => Math.round(v).toLocaleString("en-US");
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS = Array.from({ length: 24 }, (_, i) => {
  const y = 2016 + Math.floor(i / 12);
  const m = (i % 12) + 1;
  return { value: `${y}-${String(m).padStart(2, "0")}`, label: `${MONTH_NAMES[m - 1]} ${y}` };
});
const PRESETS = [
  { label: "Setpoint +2 C", s: 2, h: 0, l: 0 },
  { label: "HVAC -80% when empty", s: 0, h: 80, l: 0 },
  { label: "Lighting -30% when empty", s: 0, h: 0, l: 30 },
  { label: "All three", s: 2, h: 80, l: 30 },
  { label: "No changes", s: 0, h: 0, l: 0 },
];

const lerpHex = (a: string, b: string, t: number) => {
  const A = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const B = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + A.map((v, k) => Math.round(v + (B[k] - v) * t).toString(16).padStart(2, "0")).join("");
};

function Bars({ rows }: { rows: WhatIfRow[] }) {
  const W = 560;
  const H = 230;
  const L = 10;
  const B = 34;
  const T = 26;
  const max = Math.max(1, ...rows.map((r) => r.baseline_kwh));
  const gw = (W - L * 2) / Math.max(1, rows.length);
  const bw = Math.min(34, gw / 3);
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img" aria-label="Energy use per building, baseline against with the measures">
      {rows.map((r, i) => {
        const cx = L + gw * i + gw / 2;
        const after = r.baseline_kwh - r.saved_kwh;
        return (
          <g key={r.building}>
            <rect x={cx - bw - 2} y={y(r.baseline_kwh)} width={bw} height={H - B - y(r.baseline_kwh)} fill="#9AA8C6" rx={3} />
            <rect x={cx + 2} y={y(after)} width={bw} height={H - B - y(after)} fill="#35D3B9" rx={3} />
            <text x={cx} y={H - B + 16} textAnchor="middle" fill="#8FA1C4" fontSize={12}>{r.building}</text>
            <text x={cx} y={y(r.baseline_kwh) - 6} textAnchor="middle" fill="#E8EEF9" fontSize={11}>
              {r.saved_kwh > 0 ? `-${r.saved_pct.toFixed(1)}%` : "0"}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function WhatIfPage({ state }: { state: TwinState }) {
  const buildings = useMemo(() => buildingsOf(state), [state]);
  const [month, setMonth] = useState("2017-07");
  const [setpoint, setSetpoint] = useState(2);
  const [hvac, setHvac] = useState(80);
  const [light, setLight] = useState(30);
  const [res, setRes] = useState<WhatIfResult | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [carbon, setCarbon] = useState<CarbonFactor | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const cache = useRef(new Map<string, WhatIfResult>());

  useEffect(() => {
    fetchCarbon().then(setCarbon).catch(() => setCarbon(null));
  }, []);

  useEffect(() => {
    const [y, m] = month.split("-").map(Number);
    const start = `${month}-01`;
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const end = `${month}-${String(last).padStart(2, "0")}`;
    const key = `${start}|${end}|${setpoint}|${hvac}|${light}`;
    const hit = cache.current.get(key);
    if (hit) {
      setRes(hit);
      setBusy(false);
      setErr(null);
      return;
    }
    let live = true;
    setBusy(true);
    const t = setTimeout(() => {
      fetchWhatIf(start, end, setpoint, hvac / 100, light / 100)
        .then((r) => {
          cache.current.set(key, r);
          if (!live) return;
          setRes(r);
          setBusy(false);
          setErr(null);
        })
        .catch((e) => {
          if (!live) return;
          setErr(e instanceof Error ? e.message : String(e));
          setBusy(false);
        });
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [month, setpoint, hvac, light]);

  const rows = res?.results ?? [];
  const campus = rows.find((r) => r.building === "CAMPUS");
  const per = rows.filter((r) => r.building !== "CAMPUS");

  const names: Record<string, string> = {};
  for (const b of buildings) names[bId(b)] = bName(b);
  const roofColors: Record<string, string> = {};
  const chipText: Record<string, string> = {};
  for (const b of buildings) {
    const id = bId(b);
    const r = per.find((x) => x.building === id);
    chipText[id] = r ? (r.saved_kwh > 0 ? `-${r.saved_pct.toFixed(1)}%` : "no saving") : "…";
    roofColors[id] = r ? lerpHex("#4B5F86", "#35D3B9", Math.min(1, r.saved_pct / 12)) : "#4B5F86";
  }
  const sel = per.find((r) => r.building === selected);
  const anyZero = !!campus && campus.saved_kwh > 0 && per.some((r) => r.saved_kwh === 0);
  const monthLabel = MONTHS.find((m) => m.value === month)?.label ?? month;

  return (
    <>
      <header className="page-head">
        <h1>What if the campus ran differently?</h1>
        <p>
          A simulation on historical electricity data (BDG2, Arizona). The HVAC and lighting split and the saving
          factors are assumptions. Nothing here controls real equipment.
        </p>
      </header>

      <div className="card wi-card">
        <div className="presets">
          <label className="field">Month to replay
            <select value={month} onChange={(e) => setMonth(e.target.value)}>
              {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </label>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              className="pill"
              aria-pressed={p.s === setpoint && p.h === hvac && p.l === light}
              onClick={() => { setSetpoint(p.s); setHvac(p.h); setLight(p.l); }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="wi-controls">
          <label className="slider">
            <span className="sl-top">Raise the cooling setpoint<b>+{setpoint.toFixed(1)} C</b></span>
            <input type="range" min={0} max={6} step={0.5} value={setpoint} onChange={(e) => setSetpoint(Number(e.target.value))} />
          </label>
          <label className="slider">
            <span className="sl-top">Cut HVAC when a building is nearly empty<b>{hvac}%</b></span>
            <input type="range" min={0} max={100} step={5} value={hvac} onChange={(e) => setHvac(Number(e.target.value))} />
          </label>
          <label className="slider">
            <span className="sl-top">Cut lighting when a building is nearly empty<b>{light}%</b></span>
            <input type="range" min={0} max={100} step={5} value={light} onChange={(e) => setLight(Number(e.target.value))} />
          </label>
        </div>
      </div>

      <div className="clockrow">
        <div className="clock-sub">{monthLabel}{busy ? " · calculating…" : ""}</div>
        <div className="stats">
          <div className="stat"><b>{campus ? n0(campus.saved_kwh) : "…"}</b><span>Energy saved, kWh</span></div>
          <div className="stat"><b>{campus ? `${campus.saved_pct.toFixed(1)}%` : "…"}</b><span>Share of campus use</span></div>
          <div className="stat"><b>{campus ? (campus.co2_saved_kg / 1000).toFixed(1) : "…"}</b><span>CO2 avoided, tonnes</span></div>
        </div>
      </div>
      {err && <p className="notice">{err}</p>}

      <div className="stage">
        <div className="view">
          <Scene
            levels={{}}
            names={names}
            hvacShare={{}}
            roofColors={roofColors}
            chipText={chipText}
            selected={selected}
            onSelect={setSelected}
            hour={12}
          />
          <p className="hint">Drag to look around, click a building. A brighter teal roof means a bigger share of that building&apos;s energy saved.</p>
          <div className="legend">
            <div>Roof colour: share of energy saved</div>
            <div className="bar save" />
            <div className="legend-row"><span>0%</span><span>12% or more</span></div>
          </div>
        </div>

        <aside className="side-col">
          <div className="card">
            <div className="tb-head">
              <strong>Energy use per building</strong>
              <span className="key"><i className="dotkey" />Baseline<i className="dotkey planted wi-after" />With the measures</span>
            </div>
            {per.length > 0 ? <Bars rows={per} /> : <p className="fine">Calculating. The first request can take a minute.</p>}
          </div>
          <div className="card">
            {sel ? (
              <>
                <h3>{names[sel.building] ?? sel.building}</h3>
                <div className="kv"><span><Icon name="bolt" size={16} />Baseline</span><b>{n0(sel.baseline_kwh)} kWh</b></div>
                <div className="kv"><span><Icon name="check" size={16} />Saved</span><b>{n0(sel.saved_kwh)} kWh ({sel.saved_pct.toFixed(1)}%)</b></div>
                <div className="kv"><span><Icon name="cool" size={16} />With the measures</span><b>{n0(sel.baseline_kwh - sel.saved_kwh)} kWh</b></div>
                <div className="kv"><span><Icon name="campus" size={16} />CO2 avoided</span><b>{n0(sel.co2_saved_kg)} kg</b></div>
              </>
            ) : (
              <p className="fine">Select a building in the 3D view to see its baseline, saving and CO2.</p>
            )}
          </div>
        </aside>
      </div>

      <section className="card assume" aria-label="Assumptions">
        <strong>What this simulation assumes</strong>
        <ul>
          <li>{res ? `${Math.round(res.saving_per_c_assumed * 100)}% of HVAC energy is saved for each degree the setpoint is raised (capped at 30%).` : "Saving per degree of setpoint raise is an assumption."}</li>
          <li>The HVAC and lighting cuts apply only when a building is under 25% occupied.</li>
          <li>The HVAC and lighting split is simulated on top of the real electricity meter.</li>
          {anyZero && <li>Buildings showing no saving have no controllable devices in the campus model. That is a limit of the model, not a finding.</li>}
          {carbon && <li>CO2 uses {carbon.kg_co2_per_kwh} kg per kWh. Source: {carbon.source}. {carbon.note}</li>}
        </ul>
      </section>
    </>
  );
}