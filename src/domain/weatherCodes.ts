/**
 * WMO weather interpretation codes used by Open-Meteo.
 * https://open-meteo.com/en/docs (section "Weather variable documentation")
 */

interface WeatherDescription {
  label: string;
  dayIcon: string;
  nightIcon: string;
}

const CODES: Record<number, WeatherDescription> = {
  0: { label: "Clear sky", dayIcon: "☀️", nightIcon: "🌙" },
  1: { label: "Mainly clear", dayIcon: "🌤️", nightIcon: "🌙" },
  2: { label: "Partly cloudy", dayIcon: "⛅", nightIcon: "☁️" },
  3: { label: "Overcast", dayIcon: "☁️", nightIcon: "☁️" },
  45: { label: "Fog", dayIcon: "🌫️", nightIcon: "🌫️" },
  48: { label: "Rime fog", dayIcon: "🌫️", nightIcon: "🌫️" },
  51: { label: "Light drizzle", dayIcon: "🌦️", nightIcon: "🌧️" },
  53: { label: "Drizzle", dayIcon: "🌦️", nightIcon: "🌧️" },
  55: { label: "Dense drizzle", dayIcon: "🌧️", nightIcon: "🌧️" },
  56: { label: "Freezing drizzle", dayIcon: "🌧️", nightIcon: "🌧️" },
  57: { label: "Dense freezing drizzle", dayIcon: "🌧️", nightIcon: "🌧️" },
  61: { label: "Light rain", dayIcon: "🌦️", nightIcon: "🌧️" },
  63: { label: "Rain", dayIcon: "🌧️", nightIcon: "🌧️" },
  65: { label: "Heavy rain", dayIcon: "🌧️", nightIcon: "🌧️" },
  66: { label: "Freezing rain", dayIcon: "🌧️", nightIcon: "🌧️" },
  67: { label: "Heavy freezing rain", dayIcon: "🌧️", nightIcon: "🌧️" },
  71: { label: "Light snow", dayIcon: "🌨️", nightIcon: "🌨️" },
  73: { label: "Snow", dayIcon: "🌨️", nightIcon: "🌨️" },
  75: { label: "Heavy snow", dayIcon: "❄️", nightIcon: "❄️" },
  77: { label: "Snow grains", dayIcon: "🌨️", nightIcon: "🌨️" },
  80: { label: "Light showers", dayIcon: "🌦️", nightIcon: "🌧️" },
  81: { label: "Showers", dayIcon: "🌧️", nightIcon: "🌧️" },
  82: { label: "Violent showers", dayIcon: "⛈️", nightIcon: "⛈️" },
  85: { label: "Snow showers", dayIcon: "🌨️", nightIcon: "🌨️" },
  86: { label: "Heavy snow showers", dayIcon: "❄️", nightIcon: "❄️" },
  95: { label: "Thunderstorm", dayIcon: "⛈️", nightIcon: "⛈️" },
  96: { label: "Thunderstorm with hail", dayIcon: "⛈️", nightIcon: "⛈️" },
  99: { label: "Severe thunderstorm with hail", dayIcon: "⛈️", nightIcon: "⛈️" },
};

const UNKNOWN: WeatherDescription = { label: "Unknown", dayIcon: "🌡️", nightIcon: "🌡️" };

export function describeWeather(code: number, isDay = true): { label: string; icon: string } {
  const entry = CODES[code] ?? UNKNOWN;
  return { label: entry.label, icon: isDay ? entry.dayIcon : entry.nightIcon };
}
