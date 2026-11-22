import type { TemperatureUnit } from "./types";

/**
 * Data is always fetched and cached in metric units. Conversion happens only
 * at display time, so switching °C/°F needs no network request and keeps
 * working while offline.
 */

export function celsiusToFahrenheit(celsius: number): number {
  return (celsius * 9) / 5 + 32;
}

export function convertTemperature(celsius: number, unit: TemperatureUnit): number {
  return unit === "fahrenheit" ? celsiusToFahrenheit(celsius) : celsius;
}

export function formatTemperature(celsius: number, unit: TemperatureUnit): string {
  return `${Math.round(convertTemperature(celsius, unit))}°${unit === "fahrenheit" ? "F" : "C"}`;
}

export function formatWindSpeed(kmh: number, unit: TemperatureUnit): string {
  return unit === "fahrenheit" ? `${Math.round(kmh * 0.621371)} mph` : `${Math.round(kmh)} km/h`;
}
