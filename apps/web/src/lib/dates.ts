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
  return new Date(iso).toLocaleString("fr-DZ", { timeZone });
}
