type Series = (number | null)[];

type Props = {
  title: string;
  forecast: Series;
  actual: Series;
  hour: number;
  loading: boolean;
  error: string | null;
  period: string;
  onHour: (h: number) => void;
};

const W = 920;
const H = 110;
const PAD = 10;
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

export function TimeBar({ title, forecast, actual, hour, loading, error, period, onHour }: Props) {
  const values = [...forecast, ...actual].filter((v): v is number => v !== null);
  const lo = values.length ? Math.min(...values) : 0;
  const hi = values.length ? Math.max(...values) : 1;
  const span = Math.max(hi - lo, hi * 0.05, 1);
  const min = lo - span * 0.15;
  const top = hi + span * 0.15;
  const x = (i: number) => (i / 23) * W;
  const y = (v: number) => H - PAD - ((v - min) / (top - min)) * (H - 2 * PAD);
  const path = (s: Series) => {
    let d = "";
    let pen = false;
    s.forEach((v, i) => {
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
      pen = true;
    });
    return d.trim();
  };
  const here = actual[hour] ?? forecast[hour];
  const status = error
    ? error
    : loading
      ? "Loading forecasts..."
      : `${period}. The forecast assumes a perfect weather forecast (observed weather). Historical Arizona data.`;

  return (
    <section className="card timeline" aria-label="Forecast and actual load through the day">
      <div className="tb-head">
        <div className="tb-title">
          <strong>{title}</strong>
          <span className="key"><i className="dash" />Forecast</span>
          <span className="key"><i />Actual</span>
        </div>
        <span className="time-chip">{hh(hour)}</span>
      </div>
      <div className="chart">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Forecast and actual load for ${title}, marker at ${hh(hour)}`}>
          <line x1={0} y1={H - 1} x2={W} y2={H - 1} stroke="#27385E" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <path d={path(forecast)} fill="none" stroke="#6C8CFF" strokeWidth={2} strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
          <path d={path(actual)} fill="none" stroke="#E8EEF9" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <line x1={x(hour)} y1={0} x2={x(hour)} y2={H} stroke="#35D3B9" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        </svg>
        {values.length > 0 && <span className="scale">{Math.round(lo)} to {Math.round(hi)} kWh</span>}
        {here !== null && <span className="dot" style={{ left: `${(hour / 23) * 100}%`, top: `${(y(here) / H) * 100}%` }} />}
      </div>
      <input
        className="hour"
        type="range"
        min={0}
        max={23}
        step={1}
        value={hour}
        aria-label="Hour of day"
        onChange={(e) => onHour(Number(e.target.value))}
      />
      <div className="ticks"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div>
      <p className="fine">{status}</p>
    </section>
  );
}