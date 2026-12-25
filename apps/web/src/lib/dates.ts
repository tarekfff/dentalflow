import { zonedDate } from "@dentalflow/validation";

/** Times are stored in UTC and shown in the clinic's timezone. */
export function formatDate(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleDateString("fr-DZ", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleString("fr-DZ", { timeZone, hourCycle: "h23" });
}

/** "14:30" in the clinic's timezone (fr-DZ defaults to a 12-hour clock). */
export function formatTime(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleTimeString("fr-DZ", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

/** A calendar date "YYYY-MM-DD" (no time zone) as "12 janv. 2030". */
export function formatDay(date: string, options: Intl.DateTimeFormatOptions = {}): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("fr-DZ", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...options,
  });
}

/** The last day before a moment, "YYYY-MM-DD" in the clinic's timezone: plans end at midnight after it. */
export function lastDayBefore(iso: string, timeZone: string): string {
  return zonedDate(new Date(new Date(iso).getTime() - 1), timeZone);
}

const DAY_MS = 86_400_000;

/** "aujourd'hui", "hier", "il y a 3 jours", then the date. Both are clinic-local "YYYY-MM-DD". */
export function daysAgo(date: string, today: string): string {
  const days = Math.round((Date.parse(today) - Date.parse(date)) / DAY_MS);
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return "hier";
  if (days <= 14) return `il y a ${days} jours`;
  return `le ${formatDay(date, { year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric" })}`;
}
