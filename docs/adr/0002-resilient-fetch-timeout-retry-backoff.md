# ADR-002: Resilient fetch with timeout, bounded retry and exponential backoff

- **Status:** Accepted
- **Date:** 2026-11-22
- **Quality attribute:** Availability
- **Scenarios:** QAS-2 (API down), QAS-3 (unreliable network), QAS-4 (API hangs)

## Context

Every forecast and city search is a request to Open-Meteo over a network we do not control. Failures come in three kinds:

- **Transient:** one request is lost (mobile handover, a brief Wi-Fi drop) but the next one works.
- **Hanging:** the server or a proxy accepts the connection but never answers. A plain `fetch` has no default timeout, so the UI would wait indefinitely.
- **Persistent:** the API is down for minutes or hours. Retrying cannot fix this.

The browser's `fetch` gives no protection against any of the three.

## Options considered

1. **Plain `fetch`, one attempt.** Simple, but every transient failure reaches the user and a hanging request never ends.
2. **Immediate retries in a loop.** This masks transient errors. But it hits a struggling server again at once, and many clients retrying in step make an outage worse.
3. **A data-fetching library (SWR, TanStack Query) with its retry options.** Mature, but it adds a dependency. Retry is tied to React rendering, which makes it hard to test without a browser. The retry decision (which errors are worth retrying) still has to be written.
4. **A small resilient-fetch module of our own with a retry policy per kind of call.**

## Decision

Use option 4: `src/infrastructure/http/resilientFetch.ts`. Every API call goes through it.

- **Timeout:** each attempt has its own `AbortController`, aborted after `timeoutMs`.
- **Bounded retry:** at most `maxAttempts` attempts, counting the first.
- **Exponential backoff with equal jitter:** the wait before attempt *n + 1* is `min(maxDelay, base × 2^(n−1))`, multiplied by a random factor between 0.5 and 1.
- **Retry only what can recover:** network errors, timeouts, and HTTP 408, 429 and 5xx. Other 4xx responses and malformed JSON fail at once.
- **Report the outcome:** a `RequestFailedError` says why the request failed (`offline`, `timeout`, `network`, `http`, `invalid-response`) and how many attempts were made, so the UI can explain it.

Policies are set in the Open-Meteo adapter:

| Call | Attempts | Timeout | Base delay | Max delay |
|---|---|---|---|---|
| Forecast (background refresh) | 3 | 6 s | 500 ms | 4 s |
| City search (user is typing) | 2 | 5 s | 300 ms | 1 s |

`sleep`, `random` and `fetch` are injected, so tests run in milliseconds and can be repeated exactly.

## Consequences

**Positive**
- Independent transient failures are masked. In the seeded experiment with a 30% per-call failure rate, success rose from 69.7% to 97.0%, close to the theoretical 1 − 0.3³ = 97.3%.
- No request waits forever. A hanging API is abandoned after at most 3 × 6 s plus 1.5 s of backoff, which is 19.5 s.
- Jitter spreads retries from many clients over time.

**Negative**
- Retry does not help when the outage is persistent or the failures are correlated. ADR-003 (last-known-good cache) covers that case.
- During an outage each refresh costs up to 3 requests instead of 1. The cap and the backoff limit this extra load.
- In the worst case (a hanging API) the user sees "Updating…" for up to about 20 s before the banner switches to degraded mode. The saved forecast stays visible during that time.
