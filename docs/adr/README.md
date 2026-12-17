# Architecture Decision Records

Decisions that shape the Weather Dashboard. The driving quality attribute is **availability**: users keep seeing useful weather data when the network or the Open-Meteo API fails.

| ADR | Decision | Status | Scenarios |
|---|---|---|---|
| [ADR-001](0001-static-spa-without-backend.md) | Static single-page app with no back end (Next.js static export) | Accepted | QAS-5 |
| [ADR-002](0002-resilient-fetch-timeout-retry-backoff.md) | Resilient fetch: timeout, bounded retry, exponential backoff with jitter | Accepted | QAS-2, QAS-3, QAS-4 |
| [ADR-003](0003-last-known-good-cache.md) | Last-known-good forecast cache in localStorage; the UI renders from the cache | Accepted | QAS-1, QAS-2, QAS-4 |
| [ADR-004](0004-service-worker-app-shell.md) | Hand-written service worker that caches the app shell only | Accepted | QAS-5 |
| [ADR-005](0005-provider-port-and-adapter.md) | Weather provider port, Open-Meteo adapter and a composition root | Accepted | All (testability) |

The quality-attribute scenarios (QAS-1 to QAS-5) are defined in the architecture report.

Each record follows the same structure: context, options considered, decision, consequences.
