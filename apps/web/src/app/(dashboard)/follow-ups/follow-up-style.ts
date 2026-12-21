import type { FollowUpStatus } from "@dentalflow/validation";

export const FOLLOW_UP_BADGE: Record<FollowUpStatus, string> = {
  PENDING: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  CONTACTED: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  BOOKED: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200",
  COMPLETED: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  UNREACHABLE: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  POSTPONED: "bg-zinc-100 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300",
  CANCELLED: "bg-zinc-100 text-zinc-500 line-through dark:bg-zinc-900 dark:text-zinc-400",
};
