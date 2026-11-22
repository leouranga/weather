"use client";

import { type City, type CurrentConditions, type TemperatureUnit } from "@/domain/types";
import { formatTemperature, formatWindSpeed } from "@/domain/units";
import { describeWeather } from "@/domain/weatherCodes";
import { Card } from "./ui";

interface Props {
  city: City;
  current: CurrentConditions;
  unit: TemperatureUnit;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}

export function CurrentWeather({ city, current, unit, isFavorite, onToggleFavorite }: Props) {
  const weather = describeWeather(current.weatherCode, current.isDay);

  return (
    <Card as="article" aria-labelledby="current-heading">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="current-heading" className="truncate text-2xl font-semibold text-slate-900">
            {city.name}
          </h2>
          <p className="truncate text-sm text-slate-500">
            {[city.region, city.country].filter(Boolean).join(", ")}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-pressed={isFavorite}
          className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-amber-700 ring-1 ring-amber-300 hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
        >
          {isFavorite ? "★ Saved" : "☆ Save"}
        </button>
      </div>

      <div className="mt-5 flex items-center gap-4">
        <span className="text-6xl leading-none" aria-hidden>
          {weather.icon}
        </span>
        <div>
          <p className="text-5xl font-bold tracking-tight text-slate-900">
            {formatTemperature(current.temperatureC, unit)}
          </p>
          <p className="text-lg text-slate-600">{weather.label}</p>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-slate-50 p-3">
          <dt className="text-xs uppercase tracking-wide text-slate-500">Feels like</dt>
          <dd className="mt-1 font-semibold text-slate-900">
            {formatTemperature(current.apparentTemperatureC, unit)}
          </dd>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <dt className="text-xs uppercase tracking-wide text-slate-500">Humidity</dt>
          <dd className="mt-1 font-semibold text-slate-900">{Math.round(current.humidityPercent)}%</dd>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <dt className="text-xs uppercase tracking-wide text-slate-500">Wind</dt>
          <dd className="mt-1 font-semibold text-slate-900">{formatWindSpeed(current.windSpeedKmh, unit)}</dd>
        </div>
      </dl>
    </Card>
  );
}
