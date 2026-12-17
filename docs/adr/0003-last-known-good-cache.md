# ADR-003: Last-known-good forecast cache; the UI renders from the cache

- **Status:** Accepted
- **Date:** 2026-11-22
- **Quality attribute:** Availability (graceful degradation)
- **Scenarios:** QAS-1 (connection lost), QAS-2 (API down), QAS-4 (API hangs)

## Context

A must-have feature is "last data shown with its time when the network fails". Retry (ADR-002) only helps with short, independent failures. When the device is offline or the API is down, no number of retries returns fresh data. The app needs a copy of the last good forecast per city, and the time that copy was fetched, so the user can judge how far to trust it.

Weather data changes slowly. Open-Meteo reports current conditions in 15-minute intervals, so a forecast that is a few minutes old is as good as a fresh one.

## Options considered

1. **No cache; show an error when a request fails.** This fails the must-have feature.
2. **Cache API responses in the service worker (HTTP-level cache).** This works offline, but the app cannot tell whether a response came from the network or the cache, or how old it is. So it cannot show "data from 2:35 PM".
3. **App-level cache in IndexedDB.** It has plenty of space, but its API is asynchronous, so the first paint cannot show cached data synchronously, and it adds code for a few kilobytes of data.
4. **App-level cache in localStorage with a timestamp per city, where the UI always renders from the cache.** This is the stale-while-revalidate pattern.

## Decision

Use option 4.

- `src/infrastructure/storage/weatherCache.ts` stores `{ forecast, fetchedAt }` per city under one versioned localStorage key, keeping at most 20 cities (oldest evicted first).
- `src/services/weatherService.ts` decides where data comes from:
  1. A cached forecast younger than **10 minutes** is used with no request.
  2. Otherwise it calls the provider through the resilient fetch and writes the result to the cache.
  3. On failure it returns the last-known-good copy (`stale-cache`) and records the reason.
  4. With no copy at all, it returns a friendly error.
  5. When the browser reports it is offline, step 2 is skipped, so the fallback is immediate.
- The React hooks read the forecast from the cache, not from the request. A failed request therefore never clears the screen; the status banner shows the fetch time, the age and the reason.
- Forecasts are stored in metric units only. °C/°F conversion happens at display time, so the unit switch works offline and one copy per city is enough.

## Consequences

**Positive**
- For any city viewed before, weather data stays on screen through every failure. In the experiment, data was shown for 100% of refreshes at failure rates up to 50%.
- The fetch timestamp lets the UI be honest about stale data ("Showing saved data from Nov 22, 10:33 AM (25 min ago)").
- Repeated views within 10 minutes send no request at all, which reduces exposure to failures and load on the API.

**Negative**
- A city never loaded before has nothing to fall back on (for example, a first visit while offline).
- Cached data can be hours or days old. The UI shows its age but cannot make it current.
- localStorage is limited to about 5 MB and is synchronous. A cached forecast measured about 0.7 KB per city (1,381 bytes for two cities), so the 20-city cap keeps the cache near 14 KB. Storage errors fall back to memory.
- Each browser and device has its own cache; nothing is shared between a user's devices.
