import type { CachedForecast } from "@/domain/types";
import type { ReadableStore, Store } from "./store";

/**
 * Last-known-good cache of forecasts, one entry per city, each stamped with
 * the time it was fetched. This is what the app falls back to when the
 * network or the API fails.
 */

export type CacheSnapshot = Readonly<Record<string, CachedForecast>>;

export interface WeatherCache extends ReadableStore<CacheSnapshot> {
  read(key: string): CachedForecast | undefined;
  write(key: string, entry: CachedForecast): void;
}

export const MAX_CACHED_CITIES = 20;

function isCachedForecast(value: unknown): value is CachedForecast {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Partial<CachedForecast>;
  return (
    typeof entry.fetchedAt === "number" &&
    typeof entry.forecast?.current?.temperatureC === "number" &&
    Array.isArray(entry.forecast?.daily)
  );
}

/** Keeps only well-formed entries from persisted data. */
export function deserializeCache(raw: unknown): CacheSnapshot | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  return Object.fromEntries(Object.entries(raw).filter(([, entry]) => isCachedForecast(entry)));
}

export function createWeatherCache(
  store: Store<CacheSnapshot>,
  maxEntries = MAX_CACHED_CITIES,
): WeatherCache {
  return {
    get: store.get,
    getServerSnapshot: store.getServerSnapshot,
    subscribe: store.subscribe,
    read: (key) => store.get()[key],
    write(key, entry) {
      store.set((prev) => {
        const next: Record<string, CachedForecast> = { ...prev, [key]: entry };
        const keys = Object.keys(next);
        if (keys.length > maxEntries) {
          // Evict the least recently fetched entries to stay within quota.
          keys
            .sort((a, b) => next[a].fetchedAt - next[b].fetchedAt)
            .slice(0, keys.length - maxEntries)
            .forEach((oldKey) => delete next[oldKey]);
        }
        return next;
      });
    },
  };
}
