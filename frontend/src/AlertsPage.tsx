import { useEffect, useMemo, useState } from "react";
import { Scene } from "./Scene";
import { useForecasts } from "./useForecasts";
import { levelsAt } from "./levels";
import { bId, bName, buildingsOf, fetchAlerts, num, type Alert, type AlertsResult, type TwinState } from "./api";

const kwh = (v: number) => Math.round(v).toLocaleString("en-US");
const when = (t: string) => `${t.slice(0, 10)} ${t.slice(11, 16)}`;
const isPlanted = (a: Alert) => !!a.injected && a.injected !== "none";

const L = 150;
const R = 16;
const TOP = 26;
const ROW = 34;
const W = 1000;

export function AlertsPage({ state }: { state: TwinState }) {
  const buildings = useMemo(() => buildingsOf(state), [state]);
  const ids = useMemo(() => buildings.map((b) => bId(b)).filter(Boolean), [buildings]);
  const [start, setStart] = useState("2017-11-13");
  const [end, setEnd] = useState("2017-11-17");
  const [demo, setDemo] = useState(true);
  const [result, setResult] = useState<AlertsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string[]>([]);
  const [picked, setPicked] = useState<number | null>(null);

  const badRange = start > end;
  useEffect(() => {
    if (badRange) return;
    let live = true;
    setLoading(true);
    setError(null);
    fetchAlerts(start, end, demo)
      .then((r) => {
        if (!live) return;
        setResult(r);
        setPicked(null);
        setLoading(false);
      })
      .catch((e) => {
        if (!live) return;
        setError(e instanceof Error ? e.message : String(e));
        setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [start, end, demo, badRange]);

  const shown = useMemo(
    () => (result?.alerts ?? []).filter((a) => filter.length === 0 || filter.includes(a.building_id)),
    [result, filter],
  );
  const nPlanted = shown.filter(isPlanted).length;
  const cur = picked !== null ? shown[picked] : undefined;

  const fdate = cur ? cur.time.slice(0, 10) : start;
  const hour = cur ? Number(cur.time.slice(11, 13)) : 12;
  const { days } = useForecasts(ids, fdate);
  const levels = useMemo(() => levelsAt(ids, days, hour), [ids, days, hour]);

  const names: Record<string, string> = {};
  const hvacShare: Record<string, number | null> = {};
  for (const b of buildings) {
    names[bId(b)] = bName(b);
    hvacShare[bId(b)] = num(b.hvac_share);
  }
  const flagged = cur ? [cur.building_id] : Array.from(new Set(shown.map((a) => a.building_id)));

  const toggle = (id: string) => {
    setFilter((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
    setPicked(null);
  };

  const t0 = Date.parse(`${start}T00:00:00Z`);
  const t1 = Date.parse(`${end}T00:00:00Z`) + 86400000;
  const nDays = Math.max(1, Math.round((t1 - t0) / 86400000));
  const H = TOP + ids.length * ROW + 24;
  const xOf = (t: string) => L + ((Date.parse(t.replace(" ", "T") + "Z") - t0) / (t1 - t0)) * (W - L - R);
  const step = Math.max(1, Math.ceil(nDays / 10));
  const ticks = Array.from({ length: Math.ceil(nDays / step) }, (_, i) => i * step);
  const problem = badRange ? "The start date must be on or before the end date." : error;

  return (
    <>
      <header className="page-head">
        <h1>Alerts</h1>
        <p>
          Readings far outside the forecast, and meters stuck on one value. Historical data from the BDG2 dataset
          (Arizona, 2016-2017) replayed through the pipeline. HVAC, lighting and occupancy are simulated.
        </p>
      </header>

      <div className="clockrow">
        <div>
          <div className="controls">
            <label className="field">From
              <input type="date" min="2017-11-01" max="2017-12-31" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
            </label>
            <label className="field">To
              <input type="date" min="2017-11-01" max="2017-12-31" value={end} onChange={(e) => e.target.value && setEnd(e.target.value)} />
            </label>
            <label className="check">
              <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
              Include planted test faults (synthetic)
            </label>
          </div>
          <div className="pills" role="group" aria-label="Filter by building">
            {buildings.map((b) => (
              <button key={bId(b)} className="pill" aria-pressed={filter.includes(bId(b))} onClick={() => toggle(bId(b))}>
                {bId(b)} {bName(b)}
              </button>
            ))}
          </div>
        </div>
        <div className="stats">
          <div className="stat"><b>{loading ? "…" : shown.length}</b><span>Alerts</span></div>
          {demo && <div className="stat hot"><b>{loading ? "…" : nPlanted}</b><span>On a planted fault</span></div>}
          {demo && <div className="stat"><b>{loading ? "…" : shown.length - nPlanted}</b><span>Not on a planted fault</span></div>}
        </div>
      </div>
      {problem && <p className="notice">{problem}</p>}
      {loading && !problem && <p className="fine">Loading alerts. The first request can take a minute.</p>}

      <div className="stage">
        <div className="view">
          <Scene
            levels={levels}
            names={names}
            hvacShare={hvacShare}
            selected={cur?.building_id ?? null}
            onSelect={(id) => {
              if (!id) return setPicked(null);
              const i = shown.findIndex((a) => a.building_id === id);
              setPicked(i >= 0 ? i : null);
            }}
            hour={hour}
            flagged={flagged}
          />
          <p className="hint">
            {cur
              ? `Showing ${when(cur.time)}. The sky, roof colours and chips are set to that hour.`
              : "Buildings with a red beacon have alerts in this range. Pick an alert to jump to its day and hour."}
          </p>
        </div>

        <aside className="side-col">
          <div className="card alert-card">
            {shown.length === 0 && !loading ? (
              <p className="fine">No alerts in this range. Widen the dates or clear the building filter.</p>
            ) : (
              <ul className="alert-list">
                {shown.map((a, i) => (
                  <li key={`${a.time}-${a.building_id}-${a.kind}`}>
                    <button className={picked === i ? "on" : ""} onClick={() => setPicked(picked === i ? null : i)}>
                      <span className="a-top">
                        <b>{when(a.time)}</b>
                        <span>{a.building_id} {names[a.building_id] ?? ""}</span>
                      </span>
                      <span className="a-mid">
                        {a.kind === "deviation"
                          ? `${kwh(a.actual)} kWh against ${kwh(a.expected)} expected, ${a.times_typical_error.toFixed(1)} times the typical error`
                          : `Meter stuck at ${kwh(a.actual)} kWh`}
                      </span>
                      {demo && (
                        <span className={`badge ${isPlanted(a) ? "planted" : ""}`}>
                          {isPlanted(a) ? `Planted ${a.injected} (synthetic)` : "Not on a planted fault"}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {!badRange && (
        <section className="card timeline" aria-label="Alerts by building over time">
          <div className="tb-head">
            <strong>Alerts by building</strong>
            <span className="key"><i className="dotkey planted" />On a planted test fault<i className="dotkey" />Not on a planted fault</span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="dotgrid" role="img" aria-label="Alerts by building and time">
            {ids.map((id, r) => (
              <g key={id}>
                <line x1={L} x2={W - R} y1={TOP + r * ROW} y2={TOP + r * ROW} stroke="#27385E" />
                <text x={L - 10} y={TOP + r * ROW + 4} textAnchor="end" fill="#8FA1C4" fontSize={13}>{id} {names[id] ?? ""}</text>
              </g>
            ))}
            {ticks.map((d) => {
              const x = L + ((d * 86400000) / (t1 - t0)) * (W - L - R);
              return (
                <text key={d} x={x} y={H - 6} fill="#8FA1C4" fontSize={12}>
                  {new Date(t0 + d * 86400000).toISOString().slice(5, 10)}
                </text>
              );
            })}
            {shown.map((a, i) => {
              const row = ids.indexOf(a.building_id);
              if (row < 0) return null;
              const r = Math.min(11, Math.max(4, 3 + Math.sqrt(a.times_typical_error) * 0.8));
              return (
                <circle
                  key={`${a.time}-${a.building_id}-${a.kind}`}
                  cx={xOf(a.time)}
                  cy={TOP + row * ROW}
                  r={r}
                  fill={demo && isPlanted(a) ? "#FF4D6D" : "#9AA8C6"}
                  fillOpacity={0.85}
                  stroke={picked === i ? "#6CF0DC" : "none"}
                  strokeWidth={2.5}
                  style={{ cursor: "pointer" }}
                  onClick={() => setPicked(picked === i ? null : i)}
                >
                  <title>{`${when(a.time)} ${a.building_id}: ${kwh(a.actual)} kWh against ${kwh(a.expected)} expected`}</title>
                </circle>
              );
            })}
          </svg>
          <p className="fine">
            {result?.note ?? ""} Alerts not on a planted fault are real detector flags on the historical data. They can be
            false alarms, or echoes of an earlier planted spike, because the forecast uses yesterday&apos;s reading.
          </p>
        </section>
      )}
    </>
  );
}