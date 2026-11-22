import { describe, expect, it } from "vitest";
import { createOpenMeteoClient, mapForecast } from "@/infrastructure/api/openMeteoClient";
import { createResilientFetch } from "@/infrastructure/http/resilientFetch";
import { jsonResponse, testCity } from "./helpers";

const rawForecast = {
  timezone: "America/Chicago",
  current: {
    time: "2026-11-22T10:00",
    temperature_2m: 17.4,
    apparent_temperature: 16.1,
    relative_humidity_2m: 71,
    wind_speed_10m: 9.3,
    weather_code: 3,
    is_day: 1,
  },
  daily: {
    time: ["2026-11-22", "2026-11-23"],
    weather_code: [3, 61],
    temperature_2m_max: [21.2, 19.0],
    temperature_2m_min: [11.5, 12.3],
    precipitation_probability_max: [5, null],
  },
};

describe("Open-Meteo adapter", () => {
  it("maps the API response into domain types", () => {
    const forecast = mapForecast(rawForecast);
    expect(forecast.current).toEqual({
      time: "2026-11-22T10:00",
      temperatureC: 17.4,
      apparentTemperatureC: 16.1,
      humidityPercent: 71,
      windSpeedKmh: 9.3,
      weatherCode: 3,
      isDay: true,
    });
    expect(forecast.daily[1]).toEqual({
      date: "2026-11-23",
      weatherCode: 61,
      maxC: 19.0,
      minC: 12.3,
      precipitationProbability: null,
    });
  });

  it("rejects responses that are missing required data", () => {
    expect(() => mapForecast({ ...rawForecast, current: undefined })).toThrow(/current conditions/);
    expect(() => mapForecast({ ...rawForecast, daily: undefined })).toThrow(/daily data/);
  });

  it("requests metric units and the 5-day forecast, and maps search results", async () => {
    const urls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      return url.includes("geocoding")
        ? jsonResponse({
            results: [{ id: 7, name: "Lafayette", latitude: 30.22, longitude: -92.02, country: "United States", admin1: "Louisiana" }],
          })
        : jsonResponse(rawForecast);
    }) as typeof fetch;
    const client = createOpenMeteoClient(createResilientFetch({ fetch: fetchImpl }));

    const cities = await client.searchCities("Lafayette");
    await client.getForecast(testCity);

    expect(cities).toEqual([
      { id: 7, name: "Lafayette", country: "United States", region: "Louisiana", latitude: 30.22, longitude: -92.02, timezone: undefined },
    ]);
    const forecastUrl = new URL(urls[1]);
    expect(forecastUrl.searchParams.get("forecast_days")).toBe("5");
    expect(forecastUrl.searchParams.get("temperature_unit")).toBeNull(); // always Celsius
  });
});
