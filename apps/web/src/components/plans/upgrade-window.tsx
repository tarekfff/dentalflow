"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Lock } from "lucide-react";
import type { PlanDto, SubscriptionDto } from "@dentalflow/validation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatMoney } from "@/lib/numbers";
import type { PlanReason } from "@/lib/plan-reason";
import { t } from "@/i18n/fr";
import { ChoosePlan } from "./choose-plan";
import { useUpgrade } from "./upgrade";

const l = t.plans;

const room = (max: number | null, needed: number) => max === null || max >= needed;

/** The cheapest plan that lifts what stopped them and still fits the clinic. */
function planFor(reason: PlanReason, { offer, plan, used }: SubscriptionDto): PlanDto | undefined {
  const more = (limit: PlanReason) => (reason === limit ? 1 : 0);
  return offer.plans
    .filter(
      (p) =>
        room(p.maxDentists, used.dentists + more("dentists")) &&
        room(p.maxReceptionists, used.receptionists + more("receptionists")) &&
        (reason === "expired"
          ? p.id === plan.id
          : reason === "dentists" || reason === "receptionists"
            ? // More people, without losing what they have.
              plan.features.every((f) => p.features.includes(f))
            : p.features.includes(reason)),
    )
    .sort((a, b) => a.monthlyPrice - b.monthlyPrice)[0];
}

function content(reason: PlanReason, s: SubscriptionDto): { title: string; text: string } {
  if (reason === "expired") return { title: l.upgrade.expiredTitle, text: l.readOnly };
  if (reason === "dentists" || reason === "receptionists") {
    const { title, text } = l.upgrade.limits[reason];
    return { title, text: text(reason === "dentists" ? s.plan.maxDentists : s.plan.maxReceptionists) };
  }
  return l.upgrade.features[reason];
}

/** Opens whenever someone tries what their plan does not allow. */
export function UpgradeWindow({ subscription: s, owner }: { subscription: SubscriptionDto; owner: boolean }) {
  const { reason, close, setReadOnly } = useUpgrade();
  const readOnly = s.plan.state === "EXPIRED";
  useEffect(() => setReadOnly(readOnly), [readOnly, setReadOnly]);

  // The last reason stays on screen while the window fades out.
  const [shown, setShown] = useState<{ reason: PlanReason; planId: string }>();
  if (reason && shown?.reason !== reason) setShown({ reason, planId: s.plan.id });
  if (!reason && shown && shown.planId !== s.plan.id) setShown(undefined);

  if (!shown) return null;
  const { title, text } = content(shown.reason, s);
  // They changed plan in this window.
  const switched = shown.planId !== s.plan.id;
  const plan = switched ? undefined : planFor(shown.reason, s);
  const trial = s.plan.state === "TRIAL";

  return (
    <Dialog open={reason !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent
        data-testid="upgrade"
        className="max-h-dvh grid-cols-[minmax(0,1fr)] gap-5 overflow-y-auto sm:max-w-md"
      >
        <span className="bg-accent text-primary flex size-12 items-center justify-center rounded-full">
          {switched ? <Check aria-hidden className="size-5" /> : <Lock aria-hidden className="size-5" />}
        </span>
        <DialogHeader>
          <DialogTitle className="text-xl">{switched ? l.switched(s.plan.name) : title}</DialogTitle>
          <DialogDescription className="text-base">{text}</DialogDescription>
        </DialogHeader>

        {switched ? null : plan ? (
          <div className="bg-ink text-ink-foreground flex flex-wrap items-end justify-between gap-x-6 gap-y-2 rounded-xl p-5">
            <div className="grid gap-1">
              <span className="text-ink-muted text-sm">
                {shown.reason === "expired" ? l.current : l.upgrade.inPlan(plan.name)}
              </span>
              <span className="font-display text-2xl leading-none font-bold tabular-nums">
                {formatMoney(plan.monthlyPrice)} <span className="font-sans text-sm font-normal">{l.perMonth}</span>
              </span>
            </div>
            <span className="text-sm">{l.dentists(plan.maxDentists)}</span>
          </div>
        ) : (
          <p className="bg-muted rounded-xl px-4 py-3 text-sm">{l.upgrade.nowhere}</p>
        )}

        {switched ? null : owner ? (
          plan ? (
            <div className="grid gap-2">
              <ChoosePlan key={plan.id} plan={plan} subscription={s} />
              <p className="text-muted-foreground text-sm">{trial ? l.trialSwitchNote : l.askNote}</p>
            </div>
          ) : null
        ) : (
          <p className="text-sm font-medium">{l.ownerDecides}</p>
        )}

        <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
          <Button asChild variant="ghost">
            <Link href="/settings/plan" onClick={close}>
              {l.compare}
            </Link>
          </Button>
          <DialogClose asChild>
            <Button variant="outline">{switched ? t.setup.dentists.done : l.upgrade.later}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
