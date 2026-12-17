# ADR-005: Weather provider port, Open-Meteo adapter and a composition root

- **Status:** Accepted
- **Date:** 2026-11-22
- **Quality attributes:** Testability and modifiability, in support of availability
- **Scenarios:** All; this decision makes QAS-1 to QAS-5 reproducible and measurable

## Context

The charter asks for evidence that the architecture achieves its quality attribute. To measure availability, the code must be run against failures on demand: an API that is down, a flaky network, a full localStorage. The real Open-Meteo service cannot be made to fail on request.

Open-Meteo's JSON field names (`temperature_2m`, `weather_code`, ...) are also specific to that provider. If components used them directly, a change in the API, or a second provider added as a fallback, would ripple through the UI.

## Options considered

1. **Components call `fetch` and read the JSON directly.** Least code, but failures can only be tested in a browser, and the UI depends on the provider's format.
2. **One shared `api.ts` module with functions.** The format is isolated, but services still import the real network and storage, so tests need global mocks.
3. **Layers with a port.**
   - `domain/ports.ts` defines a `WeatherProvider` interface in domain types.
   - `infrastructure/api/openMeteoClient.ts` implements it and maps the JSON.
   - Services are created by factories that receive their dependencies.
   - `services/index.ts` is the one composition root that wires the real implementations.

## Decision

Use option 3. The code is organised in four layers, and each layer imports only from layers below it:

```
components / hooks  ->  services  ->  infrastructure  ->  domain
```

- `createWeatherService({ provider, cache, now, isOnline })` and `createResilientFetch({ fetch, sleep, random })` take every external dependency as a parameter.
- The composition root wraps the browser's `fetch` in the fault injector (`?fault=offline|error|flaky|slow`) before handing it to the resilient fetch. Failures are therefore injected below every tactic, and every tactic is exercised by them.
- Components never import `fetch`, `localStorage` or Open-Meteo. They use hooks, which use the services from the composition root.

## Consequences

**Positive**
- The availability tactics are unit-tested with fake providers, in-memory stores, a controllable clock and a seeded random generator. The 25 tests and the 2,000-request experiment run in well under one second.
- The same code that runs in production is measured. The experiment uses the real adapter, resilient fetch and weather service with only `fetch` replaced.
- Failures can be demonstrated on the deployed site with a URL parameter, with no special build.
- A second provider could be added as another adapter of the same port, for example as a failover, without changing services or components.

**Negative**
- More files and indirection than a small app strictly needs. There are factories, interfaces and a composition root to understand.
- The fault-injection parameter ships to production. It only affects the visitor who adds it to their own URL and shows a visible notice, but it is still extra code in the bundle.
