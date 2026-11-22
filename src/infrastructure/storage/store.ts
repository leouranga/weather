/**
 * Minimal observable stores. React components read them through
 * `useSyncExternalStore` (see hooks/useStore.ts), which keeps server
 * prerendering and client hydration consistent.
 */

export interface ReadableStore<T> {
  get(): T;
  /** Value used while prerendering on the server and during hydration. */
  getServerSnapshot(): T;
  subscribe(listener: () => void): () => void;
}

export interface Store<T> extends ReadableStore<T> {
  set(next: T | ((prev: T) => T)): void;
}

function resolve<T>(next: T | ((prev: T) => T), prev: T): T {
  return typeof next === "function" ? (next as (prev: T) => T)(prev) : next;
}

/** In-memory store (lost on reload). */
export function createMemoryStore<T>(initial: T): Store<T> {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    getServerSnapshot: () => initial,
    set(next) {
      value = resolve(next, value);
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export interface PersistentStoreOptions<T> {
  /** Validates/migrates parsed JSON. Return undefined to discard it. */
  deserialize?: (raw: unknown) => T | undefined;
  /** Storage backend. Defaults to window.localStorage when available. */
  storage?: Storage;
}

/**
 * Store persisted to localStorage under `key`.
 *
 * Degrades gracefully: if storage is unavailable (private mode, disabled,
 * quota exceeded) or holds corrupt data, the store keeps working in memory
 * instead of crashing the app. Also syncs changes made in other tabs.
 */
export function createPersistentStore<T>(
  key: string,
  fallback: T,
  options: PersistentStoreOptions<T> = {},
): Store<T> {
  let value = fallback;
  let loaded = false;
  const listeners = new Set<() => void>();

  function backend(): Storage | undefined {
    if (options.storage) return options.storage;
    try {
      return typeof window !== "undefined" ? window.localStorage : undefined;
    } catch {
      return undefined; // Accessing localStorage can throw when it is blocked.
    }
  }

  function readFromStorage(): T {
    try {
      const raw = backend()?.getItem(key);
      if (raw == null) return fallback;
      const parsed: unknown = JSON.parse(raw);
      return options.deserialize ? (options.deserialize(parsed) ?? fallback) : (parsed as T);
    } catch {
      return fallback;
    }
  }

  function ensureLoaded() {
    if (!loaded) {
      value = readFromStorage();
      loaded = true;
    }
  }

  function notify() {
    listeners.forEach((listener) => listener());
  }

  function onStorageEvent(event: StorageEvent) {
    if (event.key !== key) return;
    value = readFromStorage();
    loaded = true;
    notify();
  }

  return {
    get() {
      ensureLoaded();
      return value;
    },
    getServerSnapshot: () => fallback,
    set(next) {
      ensureLoaded();
      value = resolve(next, value);
      try {
        backend()?.setItem(key, JSON.stringify(value));
      } catch {
        // Quota exceeded or storage disabled: keep the value in memory.
      }
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1 && typeof window !== "undefined") {
        window.addEventListener("storage", onStorageEvent);
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && typeof window !== "undefined") {
          window.removeEventListener("storage", onStorageEvent);
        }
      };
    },
  };
}
