import type { City, Preferences, TemperatureUnit } from "@/domain/types";
import type { ReadableStore, Store } from "@/infrastructure/storage/store";

/** Favourite cities, selected city and unit, persisted in the browser. */
export interface PreferencesService {
  readonly favorites: ReadableStore<City[]>;
  readonly preferences: ReadableStore<Preferences>;
  addFavorite(city: City): void;
  removeFavorite(cityId: number): void;
  toggleFavorite(city: City): void;
  selectCity(city: City | null): void;
  setUnit(unit: TemperatureUnit): void;
}

export function createPreferencesService(
  favorites: Store<City[]>,
  preferences: Store<Preferences>,
): PreferencesService {
  const addFavorite = (city: City) =>
    favorites.set((prev) => (prev.some((c) => c.id === city.id) ? prev : [...prev, city]));
  const removeFavorite = (cityId: number) => favorites.set((prev) => prev.filter((c) => c.id !== cityId));

  return {
    favorites,
    preferences,
    addFavorite,
    removeFavorite,
    toggleFavorite(city) {
      if (favorites.get().some((c) => c.id === city.id)) removeFavorite(city.id);
      else addFavorite(city);
    },
    selectCity(city) {
      preferences.set((prev) => ({ ...prev, selectedCity: city }));
    },
    setUnit(unit) {
      preferences.set((prev) => ({ ...prev, unit }));
    },
  };
}
