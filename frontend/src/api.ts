export const API_URL: string = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export type Building = { [key: string]: unknown };
export type TwinState = { [key: string]: unknown };
export type ForecastHour = { time: string; forecast_kwh: number; actual_kwh: number | null };
export type ForecastDay = {
  building_id: string;
  date: string;
  period: string;
  note?: string;
  hours: ForecastHour[];
};

export const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
export const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

export function buildingsOf(s: unknown): Building[] {
  if (!s || typeof s !== "object") return [];
  const o = s as Record<string, unknown>;
  const b = o.buildings;
  if (Array.isArray(b)) return b as Building[];
  if (b && typeof b === "object") {
    return Object.entries(b as Record<string, unknown>).map(
      ([k, v]) => ({ id: k, ...(v as object) }) as Building,
    );
  }
  if (o.campus && typeof o.campus === "object") return buildingsOf(o.campus);
  return [];
}

export const bId = (b: Building): string => str(b.building_id) ?? str(b.id) ?? "";
export const bName = (b: Building): string => str(b.name) ?? bId(b);
export const bType = (b: Building): string =>
  str(b.type) ?? str(b.building_type) ?? str(b.kind) ?? "";

export function campusName(s: unknown): string {
  if (!s || typeof s !== "object") return "Demo Campus";
  const o = s as Record<string, unknown>;
  const c = o.campus;
  return (
    str(o.name) ??
    str(c) ??
    (c && typeof c === "object" ? str((c as Record<string, unknown>).name) : undefined) ??
    "Demo Campus"
  );
}

async function getJson<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`);
  } catch {
    throw new Error(
      `Could not reach the API at ${API_URL}. Start it with: python -m uvicorn api.main:app --port 8000`,
    );
  }
  if (!res.ok) throw new Error(`The API answered ${res.status} for ${path}`);
  return (await res.json()) as T;
}

export const fetchTwinState = () => getJson<TwinState>("/twin/state");
export const fetchForecast = (id: string, date: string) =>
  getJson<ForecastDay>(`/forecast/${id}?date=${date}`);
export type Alert = {
  time: string;
  building_id: string;
  kind: string;
  actual: number;
  expected: number;
  times_typical_error: number;
  injected?: string;
};
export type AlertsResult = {
  start: string;
  end: string;
  demo_faults: boolean;
  note?: string;
  count: number;
  alerts: Alert[];
};
export const fetchAlerts = (start: string, end: string, demoFaults: boolean) =>
  getJson<AlertsResult>(`/anomalies?start=${start}&end=${end}&demo_faults=${demoFaults}`);

export type WhatIfRow = {
  building: string;
  baseline_kwh: number;
  saved_kwh: number;
  saved_pct: number;
  co2_saved_kg: number;
};
export type WhatIfResult = {
  start: string;
  end: string;
  params: { [key: string]: number };
  saving_per_c_assumed: number;
  note: string;
  results: WhatIfRow[];
};
export type CarbonFactor = { kg_co2_per_kwh: number; source: string; note?: string };

export const fetchWhatIf = (start: string, end: string, setpoint: number, hvac: number, lighting: number) =>
  getJson<WhatIfResult>(
    `/whatif?start=${start}&end=${end}&setpoint_delta_c=${setpoint}&hvac_empty_reduction=${hvac}&lighting_reduction=${lighting}`,
  );
export const fetchCarbon = () => getJson<CarbonFactor>("/carbon/factor");
