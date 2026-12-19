import type { Building } from "./api";

const fmt = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 1 });
const when = (iso: string) =>
  `${new Date(iso).toLocaleString("en-GB", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" })} UTC`;

export function Panel({ campus, buildings, selected }: { campus: string; buildings: Building[]; selected: Building | null }) {
  if (!selected) {
    const total = buildings.reduce((s, b) => s + b.energy_kwh, 0);
    const top = buildings.reduce((a, b) => (b.energy_kwh > a.energy_kwh ? b : a), buildings[0]);
    return (
      <aside className="panel">
        <h2>{campus}</h2>
        <p className="sub">{buildings.length} buildings. Click one to see its details.</p>
        <div className="big">
          <strong>{fmt(total)}</strong>
          <span>kWh</span>
        </div>
        <p className="note">Whole campus, latest reading{top ? ` (${when(top.as_of)})` : ""}.</p>
        {top && (
          <ul className="rows">
            <li><span>Busiest building</span><span>{top.name}</span></li>
            <li><span>Its share of the campus</span><span>{Math.round((top.energy_kwh / total) * 100)}%</span></li>
          </ul>
        )}
      </aside>
    );
  }
  const b = selected;
  return (
    <aside className="panel">
      <h2>{b.name}</h2>
      <p className="sub">{b.building_id}, {b.type}</p>
      <div className="big">
        <strong>{fmt(b.energy_kwh)}</strong>
        <span>kWh</span>
      </div>
      <p className="note">Latest reading, {when(b.as_of)}.</p>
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