import { useEffect, useRef, useState } from "react";
import { fetchForecast, type ForecastDay } from "./api";

export function useForecasts(ids: string[], date: string) {
  const cache = useRef(new Map<string, ForecastDay>());
  const [days, setDays] = useState<Record<string, ForecastDay>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const idsKey = ids.join(",");

  useEffect(() => {
    const list = idsKey ? idsKey.split(",") : [];
    if (list.length === 0) return;
    let live = true;
    setLoading(true);
    setError(null);
    Promise.all(
      list.map(async (id) => {
        const key = `${id}|${date}`;
        let d = cache.current.get(key);
        if (!d) {
          d = await fetchForecast(id, date);
          cache.current.set(key, d);
        }
        return [id, d] as const;
      }),
    )
      .then((rows) => {
        if (!live) return;
        setDays(Object.fromEntries(rows));
        setLoading(false);
      })
      .catch((e) => {
        if (!live) return;
        setError(e instanceof Error ? e.message : String(e));
        setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [idsKey, date]);

  return { days, loading, error };
}