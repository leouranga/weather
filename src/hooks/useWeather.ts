import { useCallback, useEffect } from "react";
import { cityKey, type City } from "@/domain/types";
import { IDLE, weatherService } from "@/services";
import { useOnlineStatus } from "./useOnlineStatus";
import { useStore } from "./useStore";

/** All cached forecasts (used to show temperatures next to favourites). */
export function useCachedForecasts() {
  return useStore(weatherService.cache);
}

/**
 * Forecast for one city. The UI always renders from the cache (last known
 * good data); refreshes run in the background and update the cache.
 *
 * Refresh triggers: city selected, connection restored, tab becomes visible
 * again. The service skips the request while cached data is still fresh.
 */
export function useWeather(city: City) {
  const cache = useStore(weatherService.cache);
  const statuses = useStore(weatherService.status);
  const online = useOnlineStatus();
  const key = cityKey(city);

  useEffect(() => {
    void weatherService.refresh(city);
  }, [city, online]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void weatherService.refresh(city);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [city]);

  const retry = useCallback(() => {
    void weatherService.refresh(city, { force: true });
  }, [city]);

  return {
    entry: cache[key],
    status: statuses[key] ?? IDLE,
    online,
    retry,
  };
}
