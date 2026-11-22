import type { City, Forecast } from "./types";

/**
 * Port for any weather data provider. The services depend on this interface,
 * not on Open-Meteo directly, so the provider could be replaced by writing a
 * new adapter without touching services or UI.
 */
export interface WeatherProvider {
  searchCities(query: string): Promise<City[]>;
  getForecast(city: City): Promise<{ forecast: Forecast; attempts: number }>;
}
