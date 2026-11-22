"use client";

import { cityKey } from "@/domain/types";
import { formatTemperature } from "@/domain/units";
import { describeWeather } from "@/domain/weatherCodes";
import { useFavorites, usePreferences } from "@/hooks/usePreferences";
import { useCachedForecasts } from "@/hooks/useWeather";
import { Card } from "./ui";

export function FavoritesList() {
  const { favorites, removeFavorite } = useFavorites();
  const { selectedCity, selectCity, unit } = usePreferences();
  const cache = useCachedForecasts();

  return (
    <Card aria-labelledby="favorites-heading">
      <h2
        id="favorites-heading"
        className="text-sm font-semibold uppercase tracking-wide text-slate-500"
      >
        Favourites
      </h2>
      {favorites.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          No favourites yet. Search for a city and tap ☆ to save it. Saved cities keep their last
          forecast for offline use.
        </p>
      ) : (
        <ul className="mt-3 space-y-1">
          {favorites.map((city) => {
            const cached = cache[cityKey(city)];
            const selected = selectedCity?.id === city.id;
            const weather = cached
              ? describeWeather(cached.forecast.current.weatherCode, cached.forecast.current.isDay)
              : null;
            return (
              <li key={city.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => selectCity(city)}
                  aria-current={selected ? "true" : undefined}
                  className={`flex flex-1 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                    selected ? "bg-sky-100 ring-1 ring-sky-300" : "hover:bg-slate-100"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-slate-900">{city.name}</span>
                    <span className="block truncate text-xs text-slate-500">{city.country}</span>
                  </span>
                  {cached && weather && (
                    <span className="shrink-0 text-sm text-slate-700">
                      <span aria-hidden>{weather.icon}</span>{" "}
                      {formatTemperature(cached.forecast.current.temperatureC, unit)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => removeFavorite(city.id)}
                  aria-label={`Remove ${city.name} from favourites`}
                  className="rounded-lg px-2 py-2 text-slate-400 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
