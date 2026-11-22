/**
 * Resilient JSON fetch: the availability tactics applied to every API call.
 *
 *  - Timeout:  each attempt is aborted after `timeoutMs`, so a hanging
 *              server cannot freeze the UI.
 *  - Retry:    transient failures (network error, timeout, HTTP 408/429/5xx)
 *              are retried up to `maxAttempts` times.
 *  - Backoff:  waits grow exponentially with random jitter between attempts,
 *              so many clients do not hammer a recovering server in sync.
 *
 * Permanent failures (other 4xx, malformed JSON) are not retried.
 */

export type FailureReason = "offline" | "timeout" | "network" | "http" | "invalid-response";

export class RequestFailedError extends Error {
  readonly reason: FailureReason;
  readonly attempts: number;
  readonly status?: number;

  constructor(
    message: string,
    options: { reason: FailureReason; attempts: number; status?: number; cause?: unknown },
  ) {
    super(message, { cause: options.cause });
    this.name = "RequestFailedError";
    this.reason = options.reason;
    this.attempts = options.attempts;
    this.status = options.status;
  }
}

export interface RetryPolicy {
  /** Total attempts including the first one. */
  maxAttempts: number;
  /** Per-attempt timeout. */
  timeoutMs: number;
  /** Delay before the 2nd attempt; doubles after each failure. */
  baseDelayMs: number;
  /** Upper bound for a single backoff delay. */
  maxDelayMs: number;
}

export interface ResilientFetchDeps {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

export interface FetchJsonResult<T> {
  data: T;
  /** How many attempts were needed (1 = first try succeeded). */
  attempts: number;
}

export type FetchJson = <T>(url: string, policy: RetryPolicy) => Promise<FetchJsonResult<T>>;

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Exponential backoff with "equal jitter": between 50% and 100% of the step. */
export function backoffDelay(attempt: number, policy: RetryPolicy, random: () => number): number {
  const step = Math.min(policy.maxDelayMs, policy.baseDelayMs * 2 ** (attempt - 1));
  return Math.round(step * (0.5 + random() * 0.5));
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

/** One attempt with a timeout. Throws RequestFailedError (attempts filled in by caller). */
async function attemptOnce<T>(url: string, fetchImpl: typeof fetch, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response: Response;
    try {
      response = await fetchImpl(url, { signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new RequestFailedError(`Request timed out after ${timeoutMs} ms`, {
          reason: "timeout",
          attempts: 0,
          cause: error,
        });
      }
      throw new RequestFailedError("Network error", { reason: "network", attempts: 0, cause: error });
    }

    if (!response.ok) {
      throw new RequestFailedError(`Server responded with HTTP ${response.status}`, {
        reason: "http",
        status: response.status,
        attempts: 0,
      });
    }

    try {
      return (await response.json()) as T;
    } catch (error) {
      if (controller.signal.aborted) {
        throw new RequestFailedError(`Request timed out after ${timeoutMs} ms`, {
          reason: "timeout",
          attempts: 0,
          cause: error,
        });
      }
      throw new RequestFailedError("Response was not valid JSON", {
        reason: "invalid-response",
        attempts: 0,
        cause: error,
      });
    }
  } finally {
    clearTimeout(timer);
  }
}

function isRetryable(error: RequestFailedError): boolean {
  switch (error.reason) {
    case "timeout":
    case "network":
      return true;
    case "http":
      return error.status !== undefined && isRetryableStatus(error.status);
    default:
      return false;
  }
}

export function createResilientFetch(deps: ResilientFetchDeps = {}): FetchJson {
  const sleep = deps.sleep ?? defaultSleep;
  const random = deps.random ?? Math.random;

  return async function fetchJson<T>(url: string, policy: RetryPolicy): Promise<FetchJsonResult<T>> {
    // Resolved per call so tests and fault injection can swap fetch at runtime.
    const fetchImpl = deps.fetch ?? globalThis.fetch.bind(globalThis);

    for (let attempt = 1; ; attempt++) {
      try {
        const data = await attemptOnce<T>(url, fetchImpl, policy.timeoutMs);
        return { data, attempts: attempt };
      } catch (error) {
        const failure =
          error instanceof RequestFailedError
            ? error
            : new RequestFailedError("Unexpected error", { reason: "network", attempts: 0, cause: error });

        if (attempt >= policy.maxAttempts || !isRetryable(failure)) {
          throw new RequestFailedError(failure.message, {
            reason: failure.reason,
            status: failure.status,
            attempts: attempt,
            cause: failure.cause,
          });
        }
        await sleep(backoffDelay(attempt, policy, random));
      }
    }
  };
}
