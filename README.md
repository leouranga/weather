# Weather Dashboard

CMPS 570 Software Architecture final project. Architecture focus: **availability** (caching, retry and graceful degradation).

Search for cities, save favourites, and see the current weather and a 5-day forecast from the free [Open-Meteo](https://open-meteo.com/) API (no API key). When the network or the API fails, the app keeps showing the last forecast it received, together with the time it was fetched.

**Live app:** https://weather-alpha-ten-11.vercel.app/

**Architecture decisions:** [docs/adr](docs/adr/README.md)

## Features

- Search cities (Open-Meteo geocoding) and save them as favourites
- Current conditions (temperature, feels like, humidity, wind) and a 5-day forecast
- Last data shown with its time when the network fails, plus a "Try again" button
- °C / °F switch that also works offline (conversion happens in the browser)
- Opens without a connection after the first visit (service worker caches the app shell)
- Works on desktop and phone (responsive layout)

## Running it

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev          # development server at http://localhost:3000
npm test             # unit tests + availability experiment
npm run experiment   # prints the availability experiment table
npm run lint
npm run build        # static export into ./out
npm start            # serves ./out at http://localhost:3000 (service worker active)
```

The service worker is only registered in the production build (`npm run build && npm start`), not in `npm run dev`.

### Simulating failures (for the demo and the evaluation)

Add `?fault=<mode>` to the URL. Only the weather API calls are affected:

| URL | Simulates |
|---|---|
| `/?fault=offline` | API unreachable (every request fails with a network error) |
| `/?fault=error` | API down (every request returns HTTP 503) |
| `/?fault=flaky` | Unstable network (each request fails with 50% probability) |
| `/?fault=slow` | API hanging (responses take 12 s, longer than the 6 s timeout) |

You can also use Chrome DevTools → Network → **Offline** to cut the connection completely.

## Architecture

The reasons behind each decision are recorded as Architecture Decision Records in [docs/adr](docs/adr/README.md).

The app is a static Next.js single-page application with no server of its own. The code is organised in four layers, and each layer only depends on the ones below it.

- **Presentation:** React components in `src/components` and hooks in `src/hooks`.
- **Services:** `src/services` decides where data comes from.
- **Infrastructure:** `src/infrastructure` holds the Open-Meteo adapter, the resilient HTTP client and the browser storage.
- **Domain:** `src/domain` holds plain types and pure helpers.

Every API call goes through a resilient fetch that adds a per-attempt timeout, up to three retries for transient errors, and exponential backoff with jitter. The weather service caches each successful forecast in localStorage with a timestamp. It serves cached data while it is still fresh (under 10 minutes old). On failure it falls back to the last known good copy, and it skips the network straight away when the browser reports it is offline. The UI always renders from that cache, so a failed request never blanks the screen; a status banner instead says how old the data is. A service worker caches the HTML, JS and CSS, so the app opens with no connection at all. `src/services/index.ts` is the composition root where the real implementations are wired together, which keeps every part replaceable in tests.

```
src/
├── app/                  Next.js entry (layout, page, global styles)
├── components/           Presentation: dashboard, search, favourites, weather cards, status banner
├── hooks/                React glue: useWeather, useCitySearch, usePreferences, useOnlineStatus
├── services/             Application logic
│   ├── weatherService.ts     fresh cache -> network (retry) -> stale cache fallback
│   ├── searchService.ts      city search, fails fast when offline
│   ├── preferencesService.ts favourites, selected city, unit
│   └── index.ts              composition root
├── infrastructure/
│   ├── api/openMeteoClient.ts    adapter: Open-Meteo JSON -> domain types
│   ├── http/resilientFetch.ts    timeout + retry + exponential backoff
│   ├── http/faultInjection.ts    ?fault=... failure simulation
│   └── storage/                  localStorage stores and the forecast cache
└── domain/               Types, provider interface, unit conversion, weather codes, formatting
public/sw.js              Service worker (offline app shell)
tests/                    Vitest unit tests and the availability experiment
```

## Deployment

The build is a plain static site in `out/`, so any static host works:

- **Vercel:** import the GitHub repository. The Next.js preset needs no settings.
- **Netlify:** build command `npm run build`, publish directory `out`.
- **GitHub Pages:** build with `NEXT_PUBLIC_BASE_PATH=/<repository-name> npm run build` and publish `out/`.

## Tools and AI assistance

- [Next.js 16](https://nextjs.org/) (App Router, static export), React 19, TypeScript, Tailwind CSS 4
- [Vitest](https://vitest.dev/) for tests
- [Open-Meteo](https://open-meteo.com/) forecast and geocoding APIs (data under CC BY 4.0)

## Note for Windows

`npm test` runs Vitest through `scripts/vitest.mjs`. If a terminal starts in a path with a lowercase drive letter (`c:\...`), Vitest otherwise loads itself twice and every test fails with `Cannot read properties of undefined (reading 'config')`. The wrapper upper-cases the drive letter, and does nothing on macOS or Linux.
