import type { AppointmentStatus } from "@dentalflow/validation";

/** Badge classes per status; the block color itself is the dentist's. */
export const STATUS_BADGE: Record<AppointmentStatus, string> = {
  PENDING: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  CONFIRMED: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  ARRIVED: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200",
  IN_TREATMENT: "bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200",
  COMPLETED: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  CANCELLED: "bg-zinc-100 text-zinc-600 line-through dark:bg-zinc-900 dark:text-zinc-400",
  NO_SHOW: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
};
