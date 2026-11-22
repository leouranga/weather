import type { WeatherProvider } from "@/domain/ports";
import type { City, DailyForecast, Forecast } from "@/domain/types";
import { RequestFailedError, type FetchJson, type RetryPolicy } from "../http/resilientFetch";

/**
 * Adapter for the free Open-Meteo APIs (no API key).
 * Maps raw JSON into domain types and rejects malformed responses, so
 * nothing outside this file knows Open-Meteo's field names.
 */

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const FORECAST_DAYS = 5;

/** Forecast loads in the background, so it can afford more patience. */
export const FORECAST_POLICY: RetryPolicy = {
  maxAttempts: 3,
  timeoutMs: 6_000,
  baseDelayMs: 500,
  maxDelayMs: 4_000,
};

/** Search is interactive (user is typing), so it fails faster. */
export const SEARCH_POLICY: RetryPolicy = {
  maxAttempts: 2,
  timeoutMs: 5_000,
  baseDelayMs: 300,
  maxDelayMs: 1_000,
};

interface RawGeocodingResponse {
  results?: Array<{
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    country?: string;
    admin1?: string;
    timezone?: string;
  }>;
}

interface RawForecastResponse {
  timezone?: string;
  current?: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    weather_code: number;
    is_day: number;
  };
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max?: Array<number | null>;
  };
}

function invalidResponse(message: string, attempts: number): RequestFailedError {
  return new RequestFailedError(message, { reason: "invalid-response", attempts });
}

export function mapForecast(raw: RawForecastResponse, attempts = 1): Forecast {
  const { current, daily } = raw;
  if (!current || typeof current.temperature_2m !== "number") {
    throw invalidResponse("Forecast response has no current conditions", attempts);
  }
  if (!daily || !Array.isArray(daily.time) || daily.time.length === 0) {
    throw invalidResponse("Forecast response has no daily data", attempts);
  }

  const days: DailyForecast[] = daily.time.map((date, i) => ({
    date,
    weatherCode: daily.weather_code[i],
    maxC: daily.temperature_2m_max[i],
    minC: daily.temperature_2m_min[i],
    precipitationProbability: daily.precipitation_probability_max?.[i] ?? null,
  }));

  return {
    timezone: raw.timezone ?? "UTC",
    current: {
      time: current.time,
      temperatureC: current.temperature_2m,
      apparentTemperatureC: current.apparent_temperature,
      humidityPercent: current.relative_humidity_2m,
      windSpeedKmh: current.wind_speed_10m,
      weatherCode: current.weather_code,
      isDay: current.is_day === 1,
    },
    daily: days,
  };
}

export function createOpenMeteoClient(fetchJson: FetchJson): WeatherProvider {
  return {
    async searchCities(query) {
      const params = new URLSearchParams({ name: query, count: "8", language: "en", format: "json" });
      const { data } = await fetchJson<RawGeocodingResponse>(`${GEOCODING_URL}?${params}`, SEARCH_POLICY);
      return (data.results ?? []).map(
        (r): City => ({
          id: r.id,
          name: r.name,
          country: r.country ?? "",
          region: r.admin1,
          latitude: r.latitude,
          longitude: r.longitude,
          timezone: r.timezone,
        }),
      );
    },

    async getForecast(city) {
      const params = new URLSearchParams({
        latitude: String(city.latitude),
        longitude: String(city.longitude),
        current:
          "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m",
        daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        timezone: "auto",
        forecast_days: String(FORECAST_DAYS),
      });
      const { data, attempts } = await fetchJson<RawForecastResponse>(
        `${FORECAST_URL}?${params}`,
        FORECAST_POLICY,
      );
      return { forecast: mapForecast(data, attempts), attempts };
    },
  };
}
