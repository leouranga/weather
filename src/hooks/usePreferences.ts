import { preferencesService } from "@/services";
import { useStore } from "./useStore";

export function usePreferences() {
  const { unit, selectedCity } = useStore(preferencesService.preferences);
  return {
    unit,
    selectedCity,
    setUnit: preferencesService.setUnit,
    selectCity: preferencesService.selectCity,
  };
}

export function useFavorites() {
  const favorites = useStore(preferencesService.favorites);
  return {
    favorites,
    isFavorite: (cityId: number) => favorites.some((c) => c.id === cityId),
    toggleFavorite: preferencesService.toggleFavorite,
    removeFavorite: preferencesService.removeFavorite,
  };
}
