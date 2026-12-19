export type Building = {
  building_id: string;
  name: string;
  type: string;
  as_of: string;
  energy_kwh: number;
  hvac_kwh: number;
  lighting_kwh: number;
  occupancy: number;
  hvac_share: number;
  devices_expected: number;
  devices_reporting: number;
  missing_devices: string[];
  stale_devices: string[];
  data_quality: string;
};

export type TwinState = { campus: string; buildings: Building[] };

export type ForecastHour = { time: string; forecast_kwh: number; actual_kwh: number | null };

export type ForecastDay = {
  building_id: string;
  date: string;
  period: string;
  note: string;
  hours: ForecastHour[];
};

export const API_URL: string = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

async function getJson<T>(path: string, what: string): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${API_URL}${path}`);
  } catch {
    throw new Error(`Could not reach the API at ${API_URL}`);
  }
  if (!r.ok) throw new Error(`${what}: the API answered with status ${r.status}`);
  return (await r.json()) as T;
}

export const fetchTwinState = () => getJson<TwinState>("/twin/state", "Campus state");

export const fetchForecast = (id: string, date: string) =>
  getJson<ForecastDay>(`/forecast/${id}?date=${date}`, `Forecast for ${id} on ${date}`);