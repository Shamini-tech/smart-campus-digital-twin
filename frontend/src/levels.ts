import type { ForecastDay } from "./api";
import { EMPTY_LEVEL, type Level } from "./layout";

export function levelsAt(
  ids: string[],
  days: Record<string, ForecastDay>,
  hour: number,
): Record<string, Level> {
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
}