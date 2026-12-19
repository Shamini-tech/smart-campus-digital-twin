export type Plot = { x: number; z: number; w: number; d: number; h: number; floors: number };

export const PLOTS: Record<string, Plot> = {
  B01: { x: -4.2, z: -2.6, w: 3.2, d: 2.2, h: 2.2, floors: 4 },
  B02: { x: -0.4, z: -3.2, w: 2.6, d: 2.6, h: 2.4, floors: 3 },
  B03: { x: 4.0, z: -2.0, w: 3.8, d: 2.4, h: 3.4, floors: 6 },
  B04: { x: -3.8, z: 1.8, w: 2.2, d: 2.8, h: 1.8, floors: 3 },
  B05: { x: 1.2, z: 1.6, w: 4.2, d: 2.4, h: 2.0, floors: 3 },
};

export type Level = { actual: number | null; forecast: number | null; peak: number | null };
export const EMPTY_LEVEL: Level = { actual: null, forecast: null, peak: null };

export const NO_DATA = "#4A5A7A";

// Shared by the roofs and the legend gradient in App.css (same stops).
const STOPS: [number, string][] = [
  [-0.5, "#3A78B5"],
  [-0.2, "#1F9E8F"],
  [0, "#7DBE7A"],
  [0.2, "#E6C84A"],
  [0.35, "#E8933D"],
  [0.5, "#D6453D"],
];

const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

export function deviationColor(dev: number | null): string {
  if (dev === null || !Number.isFinite(dev)) return NO_DATA;
  const d = Math.max(-0.5, Math.min(0.5, dev));
  for (let i = 1; i < STOPS.length; i++) {
    if (d <= STOPS[i][0]) {
      const [a, ca] = STOPS[i - 1];
      const [b, cb] = STOPS[i];
      const t = (d - a) / (b - a);
      const A = rgb(ca);
      const B = rgb(cb);
      return (
        "#" +
        A.map((v, k) =>
          Math.round(v + (B[k] - v) * t)
            .toString(16)
            .padStart(2, "0"),
        ).join("")
      );
    }
  }
  return STOPS[STOPS.length - 1][1];
}

export function deviation(l: Level): number | null {
  if (l.actual === null || l.forecast === null || l.forecast <= 0) return null;
  return (l.actual - l.forecast) / l.forecast;
}