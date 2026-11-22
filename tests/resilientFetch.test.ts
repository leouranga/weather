import { describe, expect, it, vi } from "vitest";
import {
  backoffDelay,
  createResilientFetch,
  RequestFailedError,
  type RetryPolicy,
} from "@/infrastructure/http/resilientFetch";
import { jsonResponse } from "./helpers";

const policy: RetryPolicy = { maxAttempts: 3, timeoutMs: 50, baseDelayMs: 100, maxDelayMs: 1_000 };

const networkError = () => Promise.reject(new TypeError("Failed to fetch"));

/** A fetch that answers each call with the next scripted step. */
function scriptedFetch(...steps: Array<() => Promise<Response>>) {
  let call = 0;
  return vi.fn(() => steps[Math.min(call++, steps.length - 1)]()) as unknown as typeof fetch &
    ReturnType<typeof vi.fn>;
}

/** A fetch that never answers unless aborted (simulates a hanging server). */
const hangingFetch = vi.fn(
  (_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () =>
        reject(new DOMException("The operation was aborted.", "AbortError")),
      );
    }),
) as unknown as typeof fetch;

function setup(fetchImpl: typeof fetch) {
  const sleep = vi.fn(async () => {});
  const fetchJson = createResilientFetch({ fetch: fetchImpl, sleep, random: () => 1 });
  return { fetchJson, sleep };
}

describe("resilient fetch (timeout + retry + backoff)", () => {
  it("returns data on the first attempt when the API is healthy", async () => {
    const { fetchJson, sleep } = setup(scriptedFetch(() => Promise.resolve(jsonResponse({ ok: 1 }))));
    await expect(fetchJson("https://api.test", policy)).resolves.toEqual({ data: { ok: 1 }, attempts: 1 });
    expect(sleep).not.toHaveBeenCalled();
  });

  it("retries transient network errors and succeeds on a later attempt", async () => {
    const fetchImpl = scriptedFetch(networkError, networkError, () =>
      Promise.resolve(jsonResponse({ ok: 1 })),
    );
    const { fetchJson, sleep } = setup(fetchImpl);

    const result = await fetchJson("https://api.test", policy);

    expect(result).toEqual({ data: { ok: 1 }, attempts: 3 });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    // Exponential backoff between attempts: 100 ms, then 200 ms.
    expect(sleep.mock.calls).toEqual([[100], [200]]);
  });

  it("retries HTTP 503 (server temporarily unavailable)", async () => {
    const fetchImpl = scriptedFetch(
      () => Promise.resolve(new Response("down", { status: 503 })),
      () => Promise.resolve(jsonResponse({ ok: 1 })),
    );
    const { fetchJson } = setup(fetchImpl);
    await expect(fetchJson("https://api.test", policy)).resolves.toMatchObject({ attempts: 2 });
  });

  it("does not retry permanent errors such as HTTP 404", async () => {
    const fetchImpl = scriptedFetch(() => Promise.resolve(new Response("missing", { status: 404 })));
    const { fetchJson } = setup(fetchImpl);

    const error = await fetchJson("https://api.test", policy).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RequestFailedError);
    expect(error).toMatchObject({ reason: "http", status: 404, attempts: 1 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("does not retry malformed JSON", async () => {
    const fetchImpl = scriptedFetch(() => Promise.resolve(new Response("<html>oops</html>")));
    const { fetchJson } = setup(fetchImpl);
    await expect(fetchJson("https://api.test", policy)).rejects.toMatchObject({
      reason: "invalid-response",
      attempts: 1,
    });
  });

  it("aborts attempts that exceed the timeout instead of hanging", async () => {
    const { fetchJson } = setup(hangingFetch);
    const started = performance.now();

    const error = await fetchJson("https://api.test", policy).catch((e: unknown) => e);
    const elapsed = performance.now() - started;

    expect(error).toMatchObject({ reason: "timeout", attempts: 3 });
    // 3 attempts x 50 ms timeout (backoff sleeps are mocked): well under 1 s.
    expect(elapsed).toBeLessThan(1_000);
  });

  it("gives up after maxAttempts and reports the number of attempts", async () => {
    const fetchImpl = scriptedFetch(networkError);
    const { fetchJson } = setup(fetchImpl);
    await expect(fetchJson("https://api.test", policy)).rejects.toMatchObject({
      reason: "network",
      attempts: 3,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("grows the backoff exponentially with jitter and caps it", () => {
    const max = () => 1; // upper end of the jitter range
    const min = () => 0; // lower end of the jitter range
    expect([1, 2, 3, 4, 5].map((n) => backoffDelay(n, policy, max))).toEqual([100, 200, 400, 800, 1000]);
    expect(backoffDelay(3, policy, min)).toBe(200); // 50% of 400 ms
  });
});
