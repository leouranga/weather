/**
 * Domain model. These types are independent of Open-Meteo's JSON format:
 * the API adapter (infrastructure/api/openMeteoClient.ts) maps raw responses
 * into these shapes, so the UI never depends on the provider's field names.
 */

export interface City {
  id: number;
  name: string;
  country: string;
  /** State / province / region, when the geocoder provides one. */
  region?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface CurrentConditions {
  /** Observation time in the city's local time (ISO, no offset). */
  time: string;
  temperatureC: number;
  apparentTemperatureC: number;
  humidityPercent: number;
  windSpeedKmh: number;
  weatherCode: number;
  isDay: boolean;
}

export interface DailyForecast {
  /** Calendar date in the city's local time, "YYYY-MM-DD". */
  date: string;
  weatherCode: number;
  maxC: number;
  minC: number;
  precipitationProbability: number | null;
}

export interface Forecast {
  timezone: string;
  current: CurrentConditions;
  daily: DailyForecast[];
}

/** A forecast plus the moment it was received from the network. */
export interface CachedForecast {
  forecast: Forecast;
  /** Epoch milliseconds when the data was fetched. */
  fetchedAt: number;
}

export type TemperatureUnit = "celsius" | "fahrenheit";

export interface Preferences {
  unit: TemperatureUnit;
  selectedCity: City | null;
}

/** Stable key used to cache data per city. */
export function cityKey(city: Pick<City, "id">): string {
  return String(city.id);
}

/** Runtime check used when reading cities back from browser storage. */
export function isCity(value: unknown): value is City {
  if (typeof value !== "object" || value === null) return false;
  const c = value as Partial<City>;
  return (
    typeof c.id === "number" &&
    typeof c.name === "string" &&
    typeof c.latitude === "number" &&
    typeof c.longitude === "number"
  );
}

export function cityLabel(city: City): string {
  return [city.name, city.region, city.country].filter(Boolean).join(", ");
}
