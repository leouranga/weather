import { useEffect, useState } from "react";
import type { City } from "@/domain/types";
import { MIN_QUERY_LENGTH, describeFailure, searchService, toRequestFailedError } from "@/services";

const DEBOUNCE_MS = 300;

export type CitySearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; results: City[] }
  | { status: "error"; message: string };

interface Settled {
  query: string;
  state: CitySearchState;
}

/**
 * Debounced city search. Waits until the user pauses typing, ignores
 * responses for outdated queries, and turns failures into friendly text.
 */
export function useCitySearch(query: string): CitySearchState {
  const trimmed = query.trim();
  const [settled, setSettled] = useState<Settled>({ query: "", state: { status: "idle" } });

  useEffect(() => {
    if (trimmed.length < MIN_QUERY_LENGTH) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchService
        .search(trimmed)
        .then((results) => {
          if (!cancelled) setSettled({ query: trimmed, state: { status: "success", results } });
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          const failure = toRequestFailedError(error);
          const message =
            failure.reason === "offline"
              ? "Search needs an internet connection. Your saved cities still work offline."
              : `${describeFailure(failure)} Please try again.`;
          setSettled({ query: trimmed, state: { status: "error", message } });
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmed]);

  if (trimmed.length < MIN_QUERY_LENGTH) return { status: "idle" };
  // Results for an older query are not shown; we are still waiting.
  if (settled.query !== trimmed) return { status: "loading" };
  return settled.state;
}
