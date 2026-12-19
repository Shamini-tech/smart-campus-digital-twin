import { Color } from "three";

export type Plot = { x: number; z: number; w: number; d: number; h: number };

// Footprints for the five buildings in config/campus_model.yaml. Sizes follow the building type.
export const PLOTS: Record<string, Plot> = {
  B01: { x: -4.2, z: -2.6, w: 3.2, d: 2.2, h: 1.5 },
  B02: { x: -0.4, z: -3.2, w: 2.6, d: 2.6, h: 1.9 },
  B03: { x: 4.0, z: -2.0, w: 3.8, d: 2.4, h: 2.4 },
  B04: { x: -3.8, z: 1.8, w: 2.2, d: 2.8, h: 1.3 },
  B05: { x: 1.2, z: 1.6, w: 4.2, d: 2.4, h: 1.7 },
};

// Colour stops for the load scale. The legend bar in App.css uses the same stops.
const STOPS: [number, string][] = [
  [0, "#1F9E8F"],
  [0.25, "#7DBE7A"],
  [0.5, "#E6C84A"],
  [0.75, "#E8933D"],
  [1, "#D6453D"],
];

// t runs from 0 (lowest load) to 1 (highest load).
export function loadColor(t: number): string {
  const x = Math.min(1, Math.max(0, t));
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i];
    if (x <= t1) {
      const [t0, c0] = STOPS[i - 1];
      return `#${new Color(c0).lerp(new Color(c1), (x - t0) / (t1 - t0)).getHexString()}`;
    }
  }
  return STOPS[STOPS.length - 1][1];
}