/**
 * Fault injection for demonstrating and measuring availability.
 *
 * Add `?fault=<mode>` to the app URL to simulate a failing weather service:
 *   offline  every request fails with a network error (API unreachable)
 *   error    every request returns HTTP 503 (API down)
 *   flaky    each request fails with 50% probability (unstable network)
 *   slow     responses take 12 s, longer than the timeout (API hanging)
 *
 * Only API calls made through the resilient fetch are affected; the app
 * itself keeps loading normally.
 */

export const FAULT_MODES = ["offline", "error", "flaky", "slow"] as const;
export type FaultMode = (typeof FAULT_MODES)[number] | "none";

export const FLAKY_FAILURE_RATE = 0.5;
const SLOW_DELAY_MS = 12_000;

export function readFaultMode(): FaultMode {
  if (typeof window === "undefined") return "none";
  const value = new URLSearchParams(window.location.search).get("fault");
  return (FAULT_MODES as readonly string[]).includes(value ?? "") ? (value as FaultMode) : "none";
}

function abortError(): DOMException {
  return new DOMException("The operation was aborted.", "AbortError");
}

function delayedFetch(
  realFetch: typeof fetch,
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  delayMs: number,
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const signal = init?.signal;
    if (signal?.aborted) return reject(abortError());
    const timer = setTimeout(() => resolve(realFetch(input, init)), delayMs);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(abortError());
    });
  });
}

/** Wraps fetch so that the current fault mode is applied to each call. */
export function createFaultyFetch(
  realFetch: typeof fetch,
  getMode: () => FaultMode,
  random: () => number = Math.random,
): typeof fetch {
  return (input, init) => {
    switch (getMode()) {
      case "offline":
        return Promise.reject(new TypeError("Failed to fetch (simulated outage)"));
      case "error":
        return Promise.resolve(new Response("Simulated server error", { status: 503 }));
      case "flaky":
        return random() < FLAKY_FAILURE_RATE
          ? Promise.reject(new TypeError("Failed to fetch (simulated flaky network)"))
          : realFetch(input, init);
      case "slow":
        return delayedFetch(realFetch, input, init, SLOW_DELAY_MS);
      default:
        return realFetch(input, init);
    }
  };
}
