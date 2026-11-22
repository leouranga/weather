import { useSyncExternalStore } from "react";
import type { ReadableStore } from "@/services";

/** Subscribes a component to a service store. */
export function useStore<T>(store: ReadableStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}

const noopSubscribe = () => () => {};

/**
 * False while prerendering/hydrating, true once running in the browser.
 * Lets us show a skeleton instead of briefly flashing the empty state
 * before browser-stored data is read.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
