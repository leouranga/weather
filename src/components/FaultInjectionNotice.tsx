"use client";

import { useSyncExternalStore } from "react";
import { diagnostics, type FaultMode } from "@/services";

const DESCRIPTIONS: Record<Exclude<FaultMode, "none">, string> = {
  offline: "every API request fails with a network error",
  error: "every API request returns HTTP 503",
  flaky: "about half of API requests fail",
  slow: "API responses take longer than the timeout",
};

const noopSubscribe = () => () => {};

/** Visible reminder that a simulated failure (?fault=...) is active. */
export function FaultInjectionNotice() {
  const mode = useSyncExternalStore<FaultMode>(noopSubscribe, diagnostics.readFaultMode, () => "none");
  if (mode === "none") return null;
  return (
    <div className="mx-auto mb-4 max-w-6xl px-4">
      <p className="rounded-lg bg-fuchsia-50 px-4 py-2 text-sm text-fuchsia-900 ring-1 ring-fuchsia-200">
        <strong>Fault injection active ({mode}):</strong> {DESCRIPTIONS[mode]}. Remove{" "}
        <code className="font-mono">?fault={mode}</code> from the URL to return to normal.
      </p>
    </div>
  );
}
