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
