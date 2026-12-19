import type { Building } from "./api";
import { deviation, type Level } from "./layout";

const fmt = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 1 });
const when = (iso: string) =>
  `${new Date(iso).toLocaleString("en-GB", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" })} UTC`;
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
const diff = (l: Level | undefined) => {
  const d = deviation(l);
  if (d === null) return "no data";
  const p = Math.round(d * 100);
  return `${p > 0 ? "+" : ""}${p}%`;
};

type Props = {
  campus: string;
  buildings: Building[];
  selected: Building | null;
  levels: Record<string, Level>;
  hour: number;
  date: string;
};

export function Panel({ campus, buildings, selected, levels, hour, date }: Props) {
  const at = `${hh(hour)} on ${date}`;
  if (!selected) {
    const ls = buildings.map((b) => levels[b.building_id]);
    const complete = ls.length > 0 && ls.every((l) => l && l.actual !== null && l.forecast !== null);
    const actual = complete ? ls.reduce((s, l) => s + (l?.actual ?? 0), 0) : null;
    const forecast = complete ? ls.reduce((s, l) => s + (l?.forecast ?? 0), 0) : null;
    const withData = buildings.filter((b) => levels[b.building_id]?.actual != null);
    const top = withData.reduce<Building | null>(
      (a, b) => (a === null || (levels[b.building_id]?.actual ?? 0) > (levels[a.building_id]?.actual ?? 0) ? b : a),
      null,
    );
    return (
      <aside className="panel">
        <h2>{campus}</h2>
        <p className="sub">{buildings.length} buildings. Click one to see its details.</p>
        <div className="big">
          <strong>{actual === null ? "-" : fmt(actual)}</strong>
          <span>kWh</span>
        </div>
        <p className="note">Whole campus at {at}.</p>
        <ul className="rows">
          <li><span>Forecast</span><span>{forecast === null ? "no data" : `${fmt(forecast)} kWh`}</span></li>
          <li><span>Difference</span><span>{diff(actual === null || forecast === null ? undefined : { actual, forecast })}</span></li>
          {top && <li><span>Busiest building</span><span>{top.name}</span></li>}
        </ul>
      </aside>
    );
  }
  const b = selected;
  const l = levels[b.building_id];
  return (
    <aside className="panel">
      <h2>{b.name}</h2>
      <p className="sub">{b.building_id}, {b.type}</p>
      <div className="big">
        <strong>{l && l.actual !== null ? fmt(l.actual) : "-"}</strong>
        <span>kWh</span>
      </div>
      <p className="note">Actual load at {at}.</p>
      <ul className="rows">
        <li><span>Forecast</span><span>{l && l.forecast !== null ? `${fmt(l.forecast)} kWh` : "no data"}</span></li>
        <li><span>Difference</span><span>{diff(l)}</span></li>
      </ul>
      <h3 className="sec">Latest device status</h3>
      <p className="note">From the most recent reading, {when(b.as_of)}.</p>
      <ul className="rows">
        <li><span>Lighting</span><span>{fmt(b.lighting_kwh)} kWh</span></li>
        <li><span>HVAC</span><span>{fmt(b.hvac_kwh)} kWh</span></li>
        <li><span>People in the building</span><span>{fmt(b.occupancy)}</span></li>
        <li><span>Devices reporting</span><span>{b.devices_reporting} of {b.devices_expected}</span></li>
        <li><span>Data quality</span><span>{b.data_quality}</span></li>
      </ul>
      <span className="tag">Meter data comes from the Fox dataset. Lighting, HVAC and occupancy are simulated.</span>
    </aside>
  );
}