"use client";

import type { CachedForecast } from "@/domain/types";
import { formatAge, formatTimestamp } from "@/domain/format";
import { useNow } from "@/hooks/useNow";
import type { RefreshStatus } from "@/services";
import { Button } from "./ui";

interface Props {
  entry: CachedForecast | undefined;
  status: RefreshStatus;
  online: boolean;
  onRetry: () => void;
}

/**
 * Tells the user how trustworthy the data on screen is: live, refreshing,
 * or the last saved copy (with its time) when the service can't be reached.
 */
export function StatusBanner({ entry, status, online, onRetry }: Props) {
  const now = useNow();

  if (!entry) {
    if (status.state !== "failed") return null;
    return (
      <div role="alert" className="rounded-2xl bg-red-50 p-4 text-red-900 ring-1 ring-red-200">
        <p className="font-semibold">Weather data is unavailable right now.</p>
        <p className="mt-1 text-sm">
          {status.message} There is no saved forecast for this city yet.
        </p>
        {online && (
          <Button variant="primary" className="mt-3" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    );
  }

  const updated = `${formatTimestamp(entry.fetchedAt)} (${formatAge(entry.fetchedAt, now)})`;

  if (status.state === "loading") {
    return (
      <p role="status" className="rounded-xl bg-sky-50 px-4 py-2 text-sm text-sky-900 ring-1 ring-sky-200">
        <span className="mr-1 inline-block animate-spin" aria-hidden>
          ⟳
        </span>
        Updating… showing data from {updated}.
      </p>
    );
  }

  if (!online || status.state === "failed") {
    const reason = !online
      ? "You're offline."
      : status.state === "failed"
        ? status.message
        : "";
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-300"
      >
        <div>
          <p className="font-semibold">Showing saved data from {updated}</p>
          <p className="mt-0.5 text-sm">
            {reason}{" "}
            {online
              ? "You can keep using the last forecast or try again."
              : "It will refresh automatically when you're back online."}
          </p>
        </div>
        {online && (
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    );
  }

  const retried = status.state === "success" && status.attempts > 1;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-4 py-2 text-sm text-emerald-900 ring-1 ring-emerald-200">
      <p role="status">
        <span aria-hidden>● </span>
        Updated {updated}
        {retried && ` · succeeded after ${status.attempts} attempts`}
      </p>
      <Button variant="ghost" className="text-emerald-900 hover:bg-emerald-100" onClick={onRetry}>
        Refresh
      </Button>
    </div>
  );
}
