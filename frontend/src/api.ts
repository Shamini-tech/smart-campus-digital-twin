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

export const API_URL: string = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export async function fetchTwinState(): Promise<TwinState> {
  let r: Response;
  try {
    r = await fetch(`${API_URL}/twin/state`);
  } catch {
    throw new Error(`Could not reach the API at ${API_URL}`);
  }
  if (!r.ok) throw new Error(`The API answered with status ${r.status}`);
  return (await r.json()) as TwinState;
}