import { useEffect, useMemo, useState } from "react";
import { Scene, type Detail } from "./Scene";
import { TimeBar } from "./TimeBar";
import { Icon, type IconName } from "./Icon";
import { useForecasts } from "./useForecasts";
import { bId, bName, bType, buildingsOf, num, str, type ForecastHour, type TwinState } from "./api";
import { EMPTY_LEVEL, deviation, type Level } from "./layout";

const kwh = (v: number | null) => (v === null ? "–" : Math.round(v).toLocaleString("en-US"));
const kwh1 = (v: number | null) => (v === null ? "–" : v.toFixed(1));
const pct = (v: number | null) => (v === null ? "–" : `${v >= 0 ? "+" : ""}${Math.round(v * 100)}%`);
const tone = (v: number | null) => (v === null ? "" : v > 0.2 ? "hot" : v < -0.2 ? "cool" : "");
const nulls = (): (number | null)[] => Array.from({ length: 24 }, () => null);

export function CampusPage({ state }: { state: TwinState }) {
  const buildings = useMemo(() => buildingsOf(state), [state]);
  const ids = useMemo(() => buildings.map((b) => bId(b)).filter(Boolean), [buildings]);
  const [date, setDate] = useState("2017-12-15");
  const [hour, setHour] = useState(11);
  const [selected, setSelected] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const { days, loading, error } = useForecasts(ids, date);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setHour((h) => Math.min(23, h + 1)), 700);
    return () => clearInterval(t);
  }, [playing]);
  useEffect(() => {
    if (playing && hour >= 23) setPlaying(false);
  }, [playing, hour]);

  const levels = useMemo(() => {
    const out: Record<string, Level> = {};
    for (const id of ids) {
      const d = days[id];
      if (!d) {
        out[id] = EMPTY_LEVEL;
        continue;
      }
      const h = d.hours[hour];
      const acts = d.hours.map((x) => x.actual_kwh).filter((v): v is number => v !== null);
      const fcs = d.hours.map((x) => x.forecast_kwh);
      out[id] = {
        actual: h?.actual_kwh ?? null,
        forecast: h?.forecast_kwh ?? null,
        peak: Math.max(...(acts.length ? acts : fcs)),
      };
    }
    return out;
  }, [ids, days, hour]);

  const names: Record<string, string> = {};
  const hvacShare: Record<string, number | null> = {};
  const details: Record<string, Detail> = {};
  for (const b of buildings) {
    const id = bId(b);
    names[id] = bName(b);
    hvacShare[id] = num(b.hvac_share);
    details[id] = { hvac: num(b.hvac_kwh), lighting: num(b.lighting_kwh), people: num(b.occupancy) };
  }

  const rows = ids.map((id) => levels[id] ?? EMPTY_LEVEL);
  const haveAll = rows.length > 0 && rows.every((l) => l.actual !== null && l.forecast !== null);
  const totA = haveAll ? rows.reduce((s, l) => s + (l.actual as number), 0) : null;
  const totF = haveAll ? rows.reduce((s, l) => s + (l.forecast as number), 0) : null;
  const totDev = totA !== null && totF !== null && totF > 0 ? (totA - totF) / totF : null;

  const pick = (h: ForecastHour, kind: "a" | "f") => (kind === "a" ? h.actual_kwh : h.forecast_kwh);
  const series = (kind: "a" | "f"): (number | null)[] => {
    if (selected) return days[selected]?.hours.map((h) => pick(h, kind)) ?? nulls();
    if (ids.length === 0) return nulls();
    return Array.from({ length: 24 }, (_, i) => {
      let s = 0;
      for (const id of ids) {
        const h = days[id]?.hours[i];
        const v = h ? pick(h, kind) : null;
        if (v === null) return null;
        s += v;
      }
      return s;
    });
  };

  const period = ids.length ? (days[ids[0]]?.period ?? "") : "";
  const sel = buildings.find((b) => bId(b) === selected);
  const clock = `${String(hour).padStart(2, "0")}:00`;

  const detail: [IconName, string, string][] = sel
    ? [
        ["bulb", "Lighting", `${kwh1(num(sel.lighting_kwh))} kWh`],
        ["cool", "HVAC", `${kwh1(num(sel.hvac_kwh))} kWh`],
        ["people", "People", String(num(sel.occupancy) ?? "–")],
        ["device", "Devices reporting", `${num(sel.devices_reporting) ?? "–"} of ${num(sel.devices_expected) ?? "–"}`],
        ["check", "Data quality", String(sel.data_quality ?? "–")],
      ]
    : [];

  return (
    <>
      <header className="page-head">
        <h1>Campus Twin</h1>
        <p>
          Historical electricity data from the BDG2 dataset (Arizona, 2016-2017) replayed through the pipeline.
          HVAC, lighting and occupancy are simulated. Nothing here controls real equipment.
        </p>
      </header>

      <div className="clockrow">
        <div>
          <div className="controls">
            <input
              type="date"
              aria-label="Day to replay"
              min="2017-11-01"
              max="2017-12-31"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
            />
            <button
              className="btn"
              onClick={() => {
                if (!playing && hour >= 23) setHour(0);
                setPlaying((p) => !p);
              }}
            >
              <Icon name={playing ? "pause" : "play"} size={15} />
              {playing ? "Pause" : "Play the day"}
            </button>
          </div>
          <div className="clock">{clock}</div>
          <div className="clock-sub">{date}{period ? ` · ${period}` : ""}</div>
        </div>
        <div className="stats">
          <div className="stat"><b>{kwh(totA)}</b><span>Campus actual, kWh</span></div>
          <div className="stat"><b>{kwh(totF)}</b><span>Campus forecast, kWh</span></div>
          <div className={`stat ${tone(totDev)}`}><b>{pct(totDev)}</b><span>Versus forecast</span></div>
        </div>
      </div>
      {error && <p className="notice">{error}</p>}

      <div className="stage">
        <div className="view">
          <Scene
            levels={levels}
            names={names}
            hvacShare={hvacShare}
            details={details}
            selected={selected}
            onSelect={setSelected}
            hour={hour}
          />
          <p className="hint">Drag to look around, scroll to zoom, click a building. Window glow is that hour&apos;s load against the building&apos;s peak for the day. Fan speed follows the simulated HVAC share.</p>
          <div className="legend">
            <div>Roof colour: actual load against the forecast</div>
            <div className="bar" />
            <div className="legend-row"><span>Below</span><span>On forecast</span><span>Above</span></div>
          </div>
        </div>

        <aside className="side-col">
          <div className="card">
            <table className="table">
              <thead>
                <tr><th>Building</th><th>Actual</th><th>Forecast</th><th>Versus</th></tr>
              </thead>
              <tbody>
                {buildings.map((b) => {
                  const id = bId(b);
                  const l = levels[id] ?? EMPTY_LEVEL;
                  const dev = deviation(l);
                  return (
                    <tr key={id} className={selected === id ? "on" : ""} onClick={() => setSelected(selected === id ? null : id)}>
                      <td><span className="bname">{id} {bName(b)}</span><span className="btype">{bType(b)}</span></td>
                      <td>{kwh(l.actual)}</td>
                      <td>{kwh(l.forecast)}</td>
                      <td className={tone(dev)}>{pct(dev)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="card">
            {sel ? (
              <>
                <h3>{bName(sel)}</h3>
                <p className="fine">Latest device status{str(sel.as_of) ? `, ${str(sel.as_of)} UTC` : ""}. Lighting, HVAC and people are simulated.</p>
                {detail.map(([icon, k, v]) => (
                  <div className="kv" key={k}><span><Icon name={icon} size={16} />{k}</span><b>{v}</b></div>
                ))}
              </>
            ) : (
              <p className="fine">Select a building in the 3D view or the table to see its latest device status.</p>
            )}
          </div>
        </aside>
      </div>

      <TimeBar
        title={sel ? bName(sel) : "Whole campus"}
        forecast={series("f")}
        actual={series("a")}
        hour={hour}
        loading={loading}
        error={error}
        period={period}
        onHour={setHour}
      />
    </>
  );
}