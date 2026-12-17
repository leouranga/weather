# ADR-004: Hand-written service worker that caches the app shell only

- **Status:** Accepted
- **Date:** 2026-11-22
- **Quality attribute:** Availability
- **Scenarios:** QAS-5 (app opened with no connection)

## Context

The forecast cache (ADR-003) is only useful if the page itself can load. Without a service worker, opening or reloading the dashboard with no connection shows the browser's offline error page, even though the last forecast is sitting in localStorage.

The Next.js 16 documentation states that its offline support (`experimental.useOffline`) only covers navigations between prefetched routes, and that a full page load while offline needs a service worker.

## Options considered

1. **No service worker.** The app works offline only while the tab stays open.
2. **A PWA plugin (next-pwa or Workbox build integration).** It generates a precache list automatically, but adds a build dependency whose support for Next.js 16 static export with Turbopack was uncertain. It also tends to cache API responses by default, which would conflict with ADR-003.
3. **A small hand-written service worker (`public/sw.js`)** with a different strategy per kind of request, intercepting same-origin requests only.

## Decision

Use option 3.

| Request | Strategy | Reason |
|---|---|---|
| Page navigation | Network first, 3 s timeout, then the cached page | Users get the newest deployment when online and the cached shell when offline or on a very slow link |
| `/_next/static/*` (hashed JS, CSS, fonts) | Cache first | File names change with content, so a cached copy is never outdated |
| Other same-origin files | Stale-while-revalidate | Fast, and refreshed in the background |
| Open-Meteo API (cross-origin) | Not intercepted | Weather data is cached by the app with timestamps (ADR-003) |

`src/components/ServiceWorkerRegistrar.tsx` registers the worker in production builds only. After registration it sends the worker the URLs the page already loaded, so the shell is cached on the first visit instead of the second. Old cache versions are deleted when a new worker activates.

## Consequences

**Positive**
- After one online visit the dashboard opens with no connection and shows the last forecast with its time. This was measured in headless Chrome with the server stopped and the network emulated offline.
- Data freshness stays in one place, the weather service, because the worker never caches API responses.
- No extra dependency.

**Negative**
- The first visit must be online.
- The worker is not active in `npm run dev`, so offline behaviour must be tested with `npm run build && npm start` or on the deployed site.
- The cache name is fixed (`weather-shell-v1`), so hashed files from earlier deployments stay in Cache Storage until the name is changed. The space is small, but it grows with each deployment.
- A bug in a service worker can keep serving an old page. Navigations are network-first to limit this risk.
