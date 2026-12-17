# ADR-001: Static single-page app with no back end

- **Status:** Accepted
- **Date:** 2026-11-22
- **Quality attribute:** Availability (fewer parts that can fail), deployability

## Context

The charter rules out a back-end server of our own. Data must live in the browser or come from a free public API with no secret key, and the app must be hosted for free with a public link. Forecasts come from Open-Meteo, which can be called directly from the browser because it allows cross-origin requests and needs no key.

From an availability point of view, every component between the user and the data is something that can fail. A server of our own would add a second point of failure next to Open-Meteo.

Next.js was chosen as the React framework. By default it renders on a server, and the project template enabled `cacheComponents` and `partialPrefetching`, which only help server-rendered routes.

## Options considered

1. **Vite + React SPA.** Static files only. This is the charter's suggestion, but it has no routing or font optimisation built in.
2. **Next.js with a server.** Route handlers would proxy Open-Meteo and could keep a shared server-side cache. That adds a server, which is out of scope and is itself a new point of failure.
3. **Next.js static export (`output: "export"`).** Pages are prerendered at build time into plain HTML, JS and CSS in `out/`. All data fetching happens in the browser.

## Decision

Use option 3. `next.config.ts` sets `output: "export"` and removes the server-only `cacheComponents` and `partialPrefetching` options. The only page is a client component (`src/components/Dashboard.tsx`) that loads all data in the browser. An optional `NEXT_PUBLIC_BASE_PATH` allows hosting under a sub-path, such as GitHub Pages.

## Consequences

**Positive**
- The host serves static files from a CDN (Vercel), so there is no server of ours that can crash or run out of capacity.
- All availability logic (retry, cache, fallback) runs in the browser, where it can be unit-tested without any infrastructure.
- The build can move to Netlify or GitHub Pages without code changes.

**Negative**
- There is no shared server-side cache. Each browser has its own cache, so a user who has never loaded a city has nothing to fall back on.
- Server features of Next.js (route handlers, server actions, incremental regeneration) are unavailable. A later feature that needs a secret API key would need a different hosting model.
- The prerendered HTML cannot contain user data, so the page shows a skeleton for a moment until browser storage is read after hydration.
