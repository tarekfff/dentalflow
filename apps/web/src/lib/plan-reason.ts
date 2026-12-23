import { PLAN_FEATURES, type PlanFeature, type PlanLimit } from "@dentalflow/validation";

/** What the clinic's plan stopped: a feature, a limit, or everything because the plan is over. */
export type PlanReason = "expired" | PlanFeature | PlanLimit;

const PREFIX = "plan:";
const REASONS: readonly string[] = ["expired", "dentists", "receptionists", ...PLAN_FEATURES];

/** Travels as the `error` of an action. The time makes a second try a new message, so the window opens again. */
export function planMessage(reason: PlanReason): string {
  return `${PREFIX}${reason}:${Date.now()}`;
}

export function planReason(message: string | undefined): PlanReason | undefined {
  if (!message?.startsWith(PREFIX)) return undefined;
  const reason = message.slice(PREFIX.length).split(":")[0]!;
  return REASONS.includes(reason) ? (reason as PlanReason) : undefined;
}
