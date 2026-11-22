"use client";

import { useEffect } from "react";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Registers public/sw.js (production builds only), which caches the app
 * shell so the dashboard opens even when the device is offline.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` })
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        // The first visit loaded files before the worker existed; hand their
        // URLs to it so the app shell is cached right away.
        const urls = performance
          .getEntriesByType("resource")
          .map((entry) => entry.name)
          .filter((url) => url.startsWith(location.origin));
        registration.active?.postMessage({ type: "CACHE_URLS", urls: [location.href, ...urls] });
      })
      .catch(() => {
        // The app still works without offline shell caching.
      });
  }, []);

  return null;
}
