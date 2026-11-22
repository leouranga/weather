import { RequestFailedError } from "@/infrastructure/http/resilientFetch";

export function toRequestFailedError(error: unknown): RequestFailedError {
  if (error instanceof RequestFailedError) return error;
  return new RequestFailedError(error instanceof Error ? error.message : "Unknown error", {
    reason: "network",
    attempts: 1,
    cause: error,
  });
}

/** Turns a technical failure into a short, friendly sentence for the UI. */
export function describeFailure(error: RequestFailedError): string {
  const tries = error.attempts > 1 ? ` (tried ${error.attempts} times)` : "";
  switch (error.reason) {
    case "offline":
      return "You're offline.";
    case "timeout":
      return `The weather service took too long to respond${tries}.`;
    case "network":
      return `Couldn't reach the weather service${tries}.`;
    case "http":
      if (error.status === 429) return `The weather service is busy right now${tries}.`;
      if (error.status !== undefined && error.status >= 500) {
        return `The weather service is having problems (HTTP ${error.status})${tries}.`;
      }
      return `The weather service rejected the request (HTTP ${error.status}).`;
    case "invalid-response":
      return "The weather service sent an unexpected response.";
  }
}
