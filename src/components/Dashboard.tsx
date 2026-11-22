"use client";

import { usePreferences } from "@/hooks/usePreferences";
import { useIsClient } from "@/hooks/useStore";
import { CitySearch } from "./CitySearch";
import { ConnectionBadge } from "./ConnectionBadge";
import { FaultInjectionNotice } from "./FaultInjectionNotice";
import { FavoritesList } from "./FavoritesList";
import { UnitToggle } from "./UnitToggle";
import { Card } from "./ui";
import { WeatherPanel, WeatherSkeleton } from "./WeatherPanel";

export function Dashboard() {
  const isClient = useIsClient();
  const { selectedCity } = usePreferences();

  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
          <span aria-hidden>🌦️</span> Weather Dashboard
        </h1>
        <div className="flex items-center gap-3">
          <ConnectionBadge />
          <UnitToggle />
        </div>
      </header>

      <FaultInjectionNotice />

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-4 pb-10 lg:grid-cols-[340px_1fr]">
        <aside className="space-y-6">
          <CitySearch />
          <FavoritesList />
        </aside>
        <section aria-label="Weather">
          {!isClient ? (
            <WeatherSkeleton />
          ) : selectedCity ? (
            <WeatherPanel key={selectedCity.id} city={selectedCity} />
          ) : (
            <EmptyState />
          )}
        </section>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-6 text-xs text-slate-500">
        Weather data by{" "}
        <a className="underline hover:text-slate-700" href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Open-Meteo.com
        </a>{" "}
        (CC BY 4.0).
      </footer>
    </div>
  );
}

function EmptyState() {
  return (
    <Card as="div" className="flex flex-col items-center py-14 text-center">
      <span className="text-6xl" aria-hidden>
        🌍
      </span>
      <h2 className="mt-4 text-xl font-semibold text-slate-900">Pick a city to see its weather</h2>
      <p className="mt-2 max-w-sm text-sm text-slate-600">
        Search for a city to see current conditions and a 5-day forecast. Save it as a favourite
        and its last forecast stays available even when you lose your connection.
      </p>
    </Card>
  );
}
