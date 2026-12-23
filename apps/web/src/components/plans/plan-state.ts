import type { PlanState } from "@dentalflow/validation";

export const PLAN_STATE_STYLE: Record<PlanState, string> = {
  TRIAL: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  ACTIVE: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  EXPIRED: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
};
