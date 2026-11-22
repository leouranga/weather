"use client";

import { useState } from "react";
import type { City } from "@/domain/types";
import { useCitySearch } from "@/hooks/useCitySearch";
import { useFavorites, usePreferences } from "@/hooks/usePreferences";
import { Card } from "./ui";

export function CitySearch() {
  const [query, setQuery] = useState("");
  const search = useCitySearch(query);
  const { selectCity } = usePreferences();
  const { isFavorite, toggleFavorite } = useFavorites();

  function choose(city: City) {
    selectCity(city);
    setQuery("");
  }

  return (
    <Card aria-labelledby="search-heading">
      <h2 id="search-heading" className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        Find a city
      </h2>
      <form role="search" className="mt-3" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="city-search" className="sr-only">
          City name
        </label>
        <input
          id="city-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. London, Tokyo, New York"
          autoComplete="off"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base outline-none placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-200"
        />
      </form>

      <div aria-live="polite" className="mt-3 text-sm">
        {search.status === "loading" && <p className="text-slate-500">Searching…</p>}
        {search.status === "error" && (
          <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900 ring-1 ring-amber-200">
            {search.message}
          </p>
        )}
        {search.status === "success" && search.results.length === 0 && (
          <p className="text-slate-500">No cities found for “{query.trim()}”.</p>
        )}
      </div>

      {search.status === "success" && search.results.length > 0 && (
        <ul className="mt-1 divide-y divide-slate-100">
          {search.results.map((city) => {
            const saved = isFavorite(city.id);
            return (
              <li key={city.id} className="flex items-center gap-2 py-1">
                <button
                  type="button"
                  onClick={() => choose(city)}
                  className="flex-1 rounded-lg px-2 py-1.5 text-left hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  <span className="block font-medium text-slate-900">{city.name}</span>
                  <span className="block text-xs text-slate-500">
                    {[city.region, city.country].filter(Boolean).join(", ")}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavorite(city)}
                  aria-pressed={saved}
                  aria-label={saved ? `Remove ${city.name} from favourites` : `Save ${city.name} to favourites`}
                  className="rounded-lg px-2 py-1 text-xl text-amber-500 hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  {saved ? "★" : "☆"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
