import type { WeatherProvider } from "@/domain/ports";
import { cityKey, type CachedForecast, type City } from "@/domain/types";
import { RequestFailedError, type FailureReason } from "@/infrastructure/http/resilientFetch";
import { createMemoryStore, type ReadableStore } from "@/infrastructure/storage/store";
import type { WeatherCache } from "@/infrastructure/storage/weatherCache";
import { describeFailure, toRequestFailedError } from "./errors";

/**
 * Weather service: decides where forecast data comes from.
 *
 *   1. Fresh cache   -> use it, no request (cached data younger than FRESH_FOR_MS)
 *   2. Network       -> resilient fetch (timeout + retry + backoff), then cache it
 *   3. Stale cache   -> on failure, fall back to the last known good data
 *   4. Nothing       -> report a friendly error the UI can show with a retry button
 *
 * When the browser reports it is offline, step 2 is skipped so the fallback
 * is immediate instead of waiting for timeouts.
 */

export const FRESH_FOR_MS = 10 * 60_000;

export type RefreshStatus =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "success"; attempts: number; at: number }
  | { state: "failed"; reason: FailureReason; message: string; attempts: number; at: number };

export type RefreshOutcome =
  | { source: "cache"; entry: CachedForecast }
  | { source: "network"; entry: CachedForecast; attempts: number }
  | { source: "stale-cache"; entry: CachedForecast; error: RequestFailedError }
  | { source: "none"; error: RequestFailedError };

export type StatusSnapshot = Readonly<Record<string, RefreshStatus>>;

export interface WeatherService {
  /** Cached forecasts (last known good data), observable by the UI. */
  readonly cache: WeatherCache;
  /** Per-city refresh status, observable by the UI. */
  readonly status: ReadableStore<StatusSnapshot>;
  refresh(city: City, options?: { force?: boolean }): Promise<RefreshOutcome>;
  isFresh(entry: CachedForecast, now: number): boolean;
}

export interface WeatherServiceDeps {
  provider: WeatherProvider;
  cache: WeatherCache;
  now?: () => number;
  isOnline?: () => boolean;
  freshForMs?: number;
}

export const IDLE: RefreshStatus = { state: "idle" };

export function createWeatherService({
  provider,
  cache,
  now = Date.now,
  isOnline = () => true,
  freshForMs = FRESH_FOR_MS,
}: WeatherServiceDeps): WeatherService {
  const status = createMemoryStore<StatusSnapshot>({});
  const inFlight = new Map<string, Promise<RefreshOutcome>>();

  const setStatus = (key: string, value: RefreshStatus) =>
    status.set((prev) => ({ ...prev, [key]: value }));

  const isFresh = (entry: CachedForecast, at: number) => at - entry.fetchedAt < freshForMs;

  function fail(key: string, error: RequestFailedError): RefreshOutcome {
    setStatus(key, {
      state: "failed",
      reason: error.reason,
      message: describeFailure(error),
      attempts: error.attempts,
      at: now(),
    });
    // Graceful degradation: serve the last known good data if we have it.
    const lastGood = cache.read(key);
    return lastGood ? { source: "stale-cache", entry: lastGood, error } : { source: "none", error };
  }

  async function load(city: City, key: string): Promise<RefreshOutcome> {
    if (!isOnline()) {
      return fail(key, new RequestFailedError("Browser is offline", { reason: "offline", attempts: 0 }));
    }
    setStatus(key, { state: "loading" });
    try {
      const { forecast, attempts } = await provider.getForecast(city);
      const entry: CachedForecast = { forecast, fetchedAt: now() };
      cache.write(key, entry);
      setStatus(key, { state: "success", attempts, at: entry.fetchedAt });
      return { source: "network", entry, attempts };
    } catch (error) {
      return fail(key, toRequestFailedError(error));
    }
  }

  return {
    cache,
    status,
    isFresh,
    refresh(city, { force = false } = {}) {
      const key = cityKey(city);
      const cached = cache.read(key);
      if (!force && cached && isFresh(cached, now())) {
        return Promise.resolve({ source: "cache", entry: cached });
      }
      // Request coalescing: one request per city at a time.
      const pending = inFlight.get(key);
      if (pending) return pending;
      const request = load(city, key).finally(() => inFlight.delete(key));
      inFlight.set(key, request);
      return request;
    },
  };
}
