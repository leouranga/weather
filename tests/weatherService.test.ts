import { describe, expect, it, vi } from "vitest";
import type { WeatherProvider } from "@/domain/ports";
import { RequestFailedError } from "@/infrastructure/http/resilientFetch";
import { createMemoryStore } from "@/infrastructure/storage/store";
import { createWeatherCache, type CacheSnapshot } from "@/infrastructure/storage/weatherCache";
import { createWeatherService, FRESH_FOR_MS } from "@/services/weatherService";
import { makeForecast, testCity } from "./helpers";

const MINUTE = 60_000;

function setup(getForecast: WeatherProvider["getForecast"], options: { online?: boolean } = {}) {
  let clock = Date.UTC(2026, 10, 22, 15, 0);
  let online = options.online ?? true;
  const provider: WeatherProvider = { searchCities: vi.fn(), getForecast: vi.fn(getForecast) };
  const cache = createWeatherCache(createMemoryStore<CacheSnapshot>({}));
  const service = createWeatherService({
    provider,
    cache,
    now: () => clock,
    isOnline: () => online,
  });
  return {
    service,
    provider,
    cache,
    advance: (ms: number) => (clock += ms),
    setOnline: (value: boolean) => (online = value),
    now: () => clock,
  };
}

const succeed = (temperature = 20) => async () => ({ forecast: makeForecast(temperature), attempts: 1 });
const outage = async (): Promise<never> => {
  throw new RequestFailedError("Network error", { reason: "network", attempts: 3 });
};

describe("weather service (cache + graceful degradation)", () => {
  it("loads from the network on first view and caches it with a timestamp", async () => {
    const { service, cache, now } = setup(succeed(21));

    const outcome = await service.refresh(testCity);

    expect(outcome.source).toBe("network");
    expect(cache.read("1")).toEqual({ forecast: makeForecast(21), fetchedAt: now() });
    expect(service.status.get()["1"]).toMatchObject({ state: "success", attempts: 1 });
  });

  it("serves fresh cached data without a network request", async () => {
    const { service, provider, advance } = setup(succeed());
    await service.refresh(testCity);
    advance(FRESH_FOR_MS - MINUTE);

    const outcome = await service.refresh(testCity);

    expect(outcome.source).toBe("cache");
    expect(provider.getForecast).toHaveBeenCalledTimes(1);
  });

  it("refreshes once the cached data is older than the freshness window", async () => {
    const { service, provider, advance } = setup(succeed());
    await service.refresh(testCity);
    advance(FRESH_FOR_MS + MINUTE);

    expect((await service.refresh(testCity)).source).toBe("network");
    expect(provider.getForecast).toHaveBeenCalledTimes(2);
  });

  it("falls back to the last known good data, with its original time, when the API fails", async () => {
    const { service, provider, advance } = setup(succeed(18));
    const first = await service.refresh(testCity);
    const fetchedAt = first.source === "network" ? first.entry.fetchedAt : -1;

    vi.mocked(provider.getForecast).mockImplementation(outage);
    advance(2 * 60 * MINUTE); // two hours later the API goes down

    const outcome = await service.refresh(testCity);

    expect(outcome.source).toBe("stale-cache");
    if (outcome.source !== "stale-cache") throw new Error("unreachable");
    expect(outcome.entry.fetchedAt).toBe(fetchedAt);
    expect(outcome.entry.forecast.current.temperatureC).toBe(18);
    expect(service.status.get()["1"]).toMatchObject({
      state: "failed",
      reason: "network",
      attempts: 3,
      message: "Couldn't reach the weather service (tried 3 times).",
    });
  });

  it("reports a friendly error when the API fails and nothing is cached", async () => {
    const { service } = setup(outage);
    const outcome = await service.refresh(testCity);
    expect(outcome.source).toBe("none");
    expect(service.status.get()["1"]).toMatchObject({ state: "failed" });
  });

  it("skips the network entirely while offline and serves cached data immediately", async () => {
    const { service, provider, advance, setOnline } = setup(succeed());
    await service.refresh(testCity);
    advance(FRESH_FOR_MS * 3);
    setOnline(false);

    const outcome = await service.refresh(testCity);

    expect(outcome.source).toBe("stale-cache");
    expect(provider.getForecast).toHaveBeenCalledTimes(1); // only the first, online load
    expect(service.status.get()["1"]).toMatchObject({ state: "failed", reason: "offline" });
  });

  it("coalesces concurrent refreshes for the same city into one request", async () => {
    const { service, provider } = setup(succeed());
    await Promise.all([service.refresh(testCity), service.refresh(testCity), service.refresh(testCity)]);
    expect(provider.getForecast).toHaveBeenCalledTimes(1);
  });

  it("forces a network request on manual retry even if the cache is fresh", async () => {
    const { service, provider } = setup(succeed());
    await service.refresh(testCity);
    await service.refresh(testCity, { force: true });
    expect(provider.getForecast).toHaveBeenCalledTimes(2);
  });
});
