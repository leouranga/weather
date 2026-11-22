/** Date/time helpers for presenting data freshness and forecast days. */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "just now", "5 min ago", "3 h ago", "2 days ago". */
export function formatAge(fetchedAt: number, now: number): string {
  const age = Math.max(0, now - fetchedAt);
  if (age < MINUTE) return "just now";
  if (age < HOUR) return `${Math.floor(age / MINUTE)} min ago`;
  if (age < DAY) return `${Math.floor(age / HOUR)} h ago`;
  const days = Math.floor(age / DAY);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** Absolute time in the viewer's locale, e.g. "Nov 22, 2:35 PM". */
export function formatTimestamp(epochMs: number): string {
  return new Date(epochMs).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Parses "YYYY-MM-DD" as a local calendar date (no UTC shift). */
function parseLocalDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** "Today" for the first forecast day, otherwise the short weekday ("Mon"). */
export function formatForecastDay(isoDate: string, index: number): string {
  if (index === 0) return "Today";
  return parseLocalDate(isoDate).toLocaleDateString(undefined, { weekday: "short" });
}
