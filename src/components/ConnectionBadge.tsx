"use client";

import { useOnlineStatus } from "@/hooks/useOnlineStatus";

export function ConnectionBadge() {
  const online = useOnlineStatus();
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${
        online
          ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
          : "bg-amber-50 text-amber-900 ring-amber-300"
      }`}
    >
      <span
        aria-hidden
        className={`size-2 rounded-full ${online ? "bg-emerald-500" : "bg-amber-500"}`}
      />
      {online ? "Online" : "Offline"}
    </span>
  );
}
