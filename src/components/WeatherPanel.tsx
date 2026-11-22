"use client";

import type { City } from "@/domain/types";
import { useFavorites, usePreferences } from "@/hooks/usePreferences";
import { useWeather } from "@/hooks/useWeather";
import { CurrentWeather } from "./CurrentWeather";
import { ForecastList } from "./ForecastList";
import { StatusBanner } from "./StatusBanner";
import { Card } from "./ui";

export function WeatherPanel({ city }: { city: City }) {
  const { entry, status, online, retry } = useWeather(city);
  const { unit } = usePreferences();
  const { isFavorite, toggleFavorite } = useFavorites();

  return (
    <div className="space-y-4">
      <StatusBanner entry={entry} status={status} online={online} onRetry={retry} />
      {entry ? (
        <>
          <CurrentWeather
            city={city}
            current={entry.forecast.current}
            unit={unit}
            isFavorite={isFavorite(city.id)}
            onToggleFavorite={() => toggleFavorite(city)}
          />
          <ForecastList daily={entry.forecast.daily} unit={unit} />
        </>
      ) : (
        status.state !== "failed" && <WeatherSkeleton />
      )}
    </div>
  );
}

export function WeatherSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading forecast">
      <Card as="div" className="animate-pulse">
        <div className="h-7 w-40 rounded bg-slate-200" />
        <div className="mt-2 h-4 w-28 rounded bg-slate-100" />
        <div className="mt-6 h-14 w-48 rounded bg-slate-200" />
        <div className="mt-6 grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-slate-100" />
          ))}
        </div>
      </Card>
      <Card as="div" className="animate-pulse">
        <div className="h-4 w-32 rounded bg-slate-200" />
        <div className="mt-4 h-24 rounded-xl bg-slate-100" />
      </Card>
    </div>
  );
}
