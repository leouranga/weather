"use client";

import type { DailyForecast, TemperatureUnit } from "@/domain/types";
import { formatForecastDay } from "@/domain/format";
import { formatTemperature } from "@/domain/units";
import { describeWeather } from "@/domain/weatherCodes";
import { Card } from "./ui";

export function ForecastList({ daily, unit }: { daily: DailyForecast[]; unit: TemperatureUnit }) {
  return (
    <Card aria-labelledby="forecast-heading">
      <h3 id="forecast-heading" className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        {daily.length}-day forecast
      </h3>
      <ol className="mt-3 divide-y divide-slate-100 sm:grid sm:grid-cols-5 sm:gap-3 sm:divide-y-0">
        {daily.map((day, index) => {
          const weather = describeWeather(day.weatherCode);
          return (
            <li
              key={day.date}
              className="flex items-center justify-between gap-3 py-2 sm:flex-col sm:justify-start sm:gap-1 sm:rounded-xl sm:bg-slate-50 sm:p-3 sm:text-center"
            >
              <p className="w-20 font-medium text-slate-900 sm:w-auto">{formatForecastDay(day.date, index)}</p>
              <p className="text-3xl leading-none" title={weather.label}>
                <span aria-hidden>{weather.icon}</span>
                <span className="sr-only">{weather.label}</span>
              </p>
              <p className="w-14 text-xs text-sky-700 sm:w-auto">
                {day.precipitationProbability !== null && (
                  <>
                    <span aria-hidden>💧</span>
                    <span className="sr-only">Chance of precipitation</span> {day.precipitationProbability}%
                  </>
                )}
              </p>
              <p className="whitespace-nowrap">
                <span className="font-semibold text-slate-900">
                  <span className="sr-only">High </span>
                  {formatTemperature(day.maxC, unit)}
                </span>{" "}
                <span className="text-slate-500">
                  <span className="sr-only">Low </span>
                  {formatTemperature(day.minC, unit)}
                </span>
              </p>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
