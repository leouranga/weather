import type { WeatherProvider } from "@/domain/ports";
import type { City } from "@/domain/types";
import { RequestFailedError } from "@/infrastructure/http/resilientFetch";

export const MIN_QUERY_LENGTH = 2;

export interface SearchService {
  search(query: string): Promise<City[]>;
}

export function createSearchService({
  provider,
  isOnline = () => true,
}: {
  provider: WeatherProvider;
  isOnline?: () => boolean;
}): SearchService {
  return {
    async search(query) {
      const trimmed = query.trim();
      if (trimmed.length < MIN_QUERY_LENGTH) return [];
      // Fail fast instead of waiting for timeouts when there is no connection.
      if (!isOnline()) {
        throw new RequestFailedError("Browser is offline", { reason: "offline", attempts: 0 });
      }
      return provider.searchCities(trimmed);
    },
  };
}
