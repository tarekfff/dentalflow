import Link from "next/link";
import { Hourglass, Lock } from "lucide-react";
import type { SubscriptionDto } from "@dentalflow/validation";
import { formatDay, lastDayBefore } from "@/lib/dates";
import { requireSession } from "@/lib/session";
import { getSubscription } from "@/lib/subscription";
import { t } from "@/i18n/fr";

const l = t.plans;
const DAY_MS = 86_400_000;
/** The owner sees the end of the trial coming. */
const REMIND_DAYS = 7;

/** "Votre essai s'est terminé le…": why the clinic can't change anything. */
export function endedText({ status, plan, offer }: SubscriptionDto, timeZone: string): string {
  if (status === "TRIAL" && offer.trialDays === 0) return l.noTrial;
  const day = formatDay(lastDayBefore(plan.endsAt!, timeZone));
  return status === "TRIAL" ? l.trialOver(day) : l.paidOver(day);
}

/** On every page once the plan is over, and for the owner in the last days of the trial. */
export async function PlanBanner() {
  const { user } = await requireSession();
  const s = await getSubscription();
  const { state, endsAt } = s.plan;
  const owner = user.role === "OWNER";
  if (state === "ACTIVE" || !endsAt) return null;

  const over = state === "EXPIRED";
  const days = Math.ceil((new Date(endsAt).getTime() - new Date().getTime()) / DAY_MS);
  if (!over && (!owner || days > REMIND_DAYS)) return null;
  const Icon = over ? Lock : Hourglass;
  return (
    <div
      role="status"
      data-testid="plan-banner"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100"
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="font-medium">{over ? endedText(s, user.organization.timezone) : l.daysLeft(days)}</span>
      {over ? <span>{l.readOnly}</span> : null}
      {owner ? (
        <Link href="/settings/plan" className="ms-auto font-semibold underline underline-offset-4">
          {l.choose}
        </Link>
      ) : (
        <span className="ms-auto">{l.ownerDecides}</span>
      )}
    </div>
  );
}
