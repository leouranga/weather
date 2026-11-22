import { describe, expect, it } from "vitest";
import { createPersistentStore } from "@/infrastructure/storage/store";
import { createWeatherCache, deserializeCache } from "@/infrastructure/storage/weatherCache";
import { createMemoryStore } from "@/infrastructure/storage/store";
import { makeForecast } from "./helpers";

/** In-memory Storage double whose behaviour we can break on purpose. */
function fakeStorage(initial: Record<string, string> = {}, { quotaExceeded = false } = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => {
      if (quotaExceeded) throw new DOMException("Quota exceeded", "QuotaExceededError");
      data.set(k, v);
    },
  };
}

describe("persistent store (browser storage)", () => {
  it("restores saved values after a reload", () => {
    const storage = fakeStorage();
    createPersistentStore("k", [] as number[], { storage }).set([1, 2]);
    expect(createPersistentStore("k", [] as number[], { storage }).get()).toEqual([1, 2]);
  });

  it("falls back to defaults when stored data is corrupt", () => {
    const storage = fakeStorage({ k: "{not json" });
    expect(createPersistentStore("k", ["default"], { storage }).get()).toEqual(["default"]);
  });

  it("keeps working in memory when storage is full", () => {
    const store = createPersistentStore("k", 0, { storage: fakeStorage({}, { quotaExceeded: true }) });
    expect(() => store.set(42)).not.toThrow();
    expect(store.get()).toBe(42);
  });
});

describe("weather cache", () => {
  it("drops malformed entries when loading", () => {
    const valid = { forecast: makeForecast(), fetchedAt: 1 };
    expect(deserializeCache({ a: valid, b: { fetchedAt: "yesterday" } })).toEqual({ a: valid });
  });

  it("evicts the oldest entries beyond the size limit", () => {
    const cache = createWeatherCache(createMemoryStore({}), 2);
    cache.write("old", { forecast: makeForecast(), fetchedAt: 1 });
    cache.write("mid", { forecast: makeForecast(), fetchedAt: 2 });
    cache.write("new", { forecast: makeForecast(), fetchedAt: 3 });
    expect(Object.keys(cache.get()).sort()).toEqual(["mid", "new"]);
  });
});
