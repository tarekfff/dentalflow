import type { LeadStage } from "@dentalflow/validation";

export const STAGE_DOT: Record<LeadStage, string> = {
  NEW: "bg-highlight",
  CONTACTED: "bg-amber-500",
  BOOKED: "bg-violet-500",
  WON: "bg-emerald-500",
  LOST: "bg-zinc-400",
};

export const STAGE_BADGE: Record<LeadStage, string> = {
  NEW: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  CONTACTED: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  BOOKED: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200",
  WON: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  LOST: "bg-zinc-100 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300",
};

export const leadName = (lead: { firstName: string; lastName: string | null }) =>
  [lead.firstName, lead.lastName].filter(Boolean).join(" ");
