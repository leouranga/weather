/**
 * Composition root: the only place where concrete implementations are wired
 * together. UI code imports the ready-made services from here and never
 * touches fetch, localStorage or Open-Meteo directly.
 */
import { isCity, type City, type Preferences } from "@/domain/types";
import { createOpenMeteoClient } from "@/infrastructure/api/openMeteoClient";
import { createFaultyFetch, readFaultMode } from "@/infrastructure/http/faultInjection";
import { createResilientFetch } from "@/infrastructure/http/resilientFetch";
import { createPersistentStore } from "@/infrastructure/storage/store";
import {
  createWeatherCache,
  deserializeCache,
  type CacheSnapshot,
} from "@/infrastructure/storage/weatherCache";
import { createPreferencesService } from "./preferencesService";
import { createSearchService } from "./searchService";
import { createWeatherService } from "./weatherService";

const isOnline = () => typeof navigator === "undefined" || navigator.onLine;

const fetchJson = createResilientFetch({
  fetch: createFaultyFetch((input, init) => globalThis.fetch(input, init), readFaultMode),
});

const provider = createOpenMeteoClient(fetchJson);

const DEFAULT_PREFERENCES: Preferences = { unit: "celsius", selectedCity: null };

const favoritesStore = createPersistentStore<City[]>("weather:favorites:v1", [], {
  deserialize: (raw) => (Array.isArray(raw) ? raw.filter(isCity) : undefined),
});

const preferencesStore = createPersistentStore<Preferences>(
  "weather:preferences:v1",
  DEFAULT_PREFERENCES,
  {
    deserialize: (raw) => {
      if (typeof raw !== "object" || raw === null) return undefined;
      const p = raw as Partial<Preferences>;
      return {
        unit: p.unit === "fahrenheit" ? "fahrenheit" : "celsius",
        selectedCity: isCity(p.selectedCity) ? p.selectedCity : null,
      };
    },
  },
);

const cacheStore = createPersistentStore<CacheSnapshot>("weather:forecast-cache:v1", {}, {
  deserialize: deserializeCache,
});

export const weatherService = createWeatherService({
  provider,
  cache: createWeatherCache(cacheStore),
  isOnline,
});

export const searchService = createSearchService({ provider, isOnline });

export const preferencesService = createPreferencesService(favoritesStore, preferencesStore);

export const diagnostics = { readFaultMode };

export { MIN_QUERY_LENGTH } from "./searchService";

export { describeFailure, toRequestFailedError } from "./errors";
export { IDLE, type RefreshStatus } from "./weatherService";
export type { ReadableStore } from "@/infrastructure/storage/store";
export type { FaultMode } from "@/infrastructure/http/faultInjection";
