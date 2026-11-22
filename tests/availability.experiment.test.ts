/**
 * Availability experiment (evidence for the architecture report).
 *
 * Runs N simulated forecast requests through the real adapter, resilient
 * fetch and weather service, against an API whose individual calls fail
 * with probability p. Measures how often the user ends up seeing weather data:
 *
 *   A. No tactics        - single attempt, no fallback
 *   B. Retry             - up to 3 attempts with exponential backoff
 *   C. Retry + cache     - B, plus last-known-good data for a city viewed before
 *
 * Expected: A ~ 1 - p, B ~ 1 - p^3, C = 100%.
 * Backoff sleeps are skipped so the experiment runs in milliseconds.
 */
import { describe, expect, it } from "vitest";
import { createOpenMeteoClient } from "@/infrastructure/api/openMeteoClient";
import { createResilientFetch, type FetchJson } from "@/infrastructure/http/resilientFetch";
import { createMemoryStore } from "@/infrastructure/storage/store";
import { createWeatherCache, type CacheSnapshot } from "@/infrastructure/storage/weatherCache";
import { createWeatherService } from "@/services/weatherService";
import { jsonResponse, makeForecast, seededRandom, testCity } from "./helpers";

const REQUESTS = 2_000;
const FAILURE_RATES = [0.1, 0.3, 0.5];

const rawForecast = {
  timezone: "UTC",
  current: {
    time: "2026-11-22T10:00",
    temperature_2m: 20,
    apparent_temperature: 19,
    relative_humidity_2m: 50,
    wind_speed_10m: 10,
    weather_code: 0,
    is_day: 1,
  },
  daily: {
    time: ["2026-11-22"],
    weather_code: [0],
    temperature_2m_max: [22],
    temperature_2m_min: [12],
    precipitation_probability_max: [0],
  },
};

/** An API where each call independently fails with probability p. */
function unreliableFetch(p: number, random: () => number): typeof fetch {
  return (async () => {
    if (random() < p) throw new TypeError("Failed to fetch (simulated)");
    return jsonResponse(rawForecast);
  }) as typeof fetch;
}

function buildStack(p: number, seed: number, { retry }: { retry: boolean }) {
  const random = seededRandom(seed);
  const base = createResilientFetch({ fetch: unreliableFetch(p, random), sleep: async () => {} });
  const fetchJson: FetchJson = retry ? base : (url, policy) => base(url, { ...policy, maxAttempts: 1 });
  return createOpenMeteoClient(fetchJson);
}

async function successRate(p: number, strategy: "none" | "retry" | "retry+cache"): Promise<number> {
  const provider = buildStack(p, 42, { retry: strategy !== "none" });
  let dataShown = 0;

  if (strategy !== "retry+cache") {
    // A and B: data is shown only if the request itself succeeds.
    for (let i = 0; i < REQUESTS; i++) {
      const ok = await provider.getForecast(testCity).then(
        () => true,
        () => false,
      );
      if (ok) dataShown++;
    }
    return dataShown / REQUESTS;
  }

  // C: the user viewed this city earlier, so a last-known-good copy exists.
  const cache = createWeatherCache(createMemoryStore<CacheSnapshot>({}));
  cache.write("1", { forecast: makeForecast(), fetchedAt: 0 });
  const service = createWeatherService({ provider, cache });
  for (let i = 0; i < REQUESTS; i++) {
    const outcome = await service.refresh(testCity, { force: true });
    if (outcome.source !== "none") dataShown++;
  }
  return dataShown / REQUESTS;
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

describe("availability experiment", () => {
  it("retry and cache fallback raise the share of requests that show weather data", async () => {
    const rows: string[] = [];
    for (const p of FAILURE_RATES) {
      const none = await successRate(p, "none");
      const retry = await successRate(p, "retry");
      const retryCache = await successRate(p, "retry+cache");

      rows.push(
        `| ${pct(p)} | ${pct(none)} (expected ${pct(1 - p)}) | ${pct(retry)} (expected ${pct(1 - p ** 3)}) | ${pct(retryCache)} |`,
      );

      expect(Math.abs(none - (1 - p))).toBeLessThan(0.03);
      expect(Math.abs(retry - (1 - p ** 3))).toBeLessThan(0.03);
      expect(retry).toBeGreaterThan(none);
      expect(retryCache).toBe(1);
    }

    console.log(
      [
        "",
        `Availability experiment: ${REQUESTS} requests per cell, seed 42`,
        "| Per-call failure rate | A. No tactics | B. Retry (3 attempts) | C. Retry + last-known-good cache |",
        "|---|---|---|---|",
        ...rows,
        "",
      ].join("\n"),
    );
  });
});
