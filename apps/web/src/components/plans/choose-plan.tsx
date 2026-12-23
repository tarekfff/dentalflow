"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import type { PlanDto, SubscriptionDto } from "@dentalflow/validation";
import { choosePlanAction } from "@/app/(dashboard)/settings/plan/actions";
import { FormError } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/fr";

const l = t.plans;

/** The owner's button for a plan: changes at once during the trial, asks DentalFlow otherwise. */
export function ChoosePlan({
  plan,
  subscription: s,
  variant,
}: {
  plan: PlanDto;
  subscription: SubscriptionDto;
  variant?: "default" | "outline";
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const trial = s.plan.state === "TRIAL";
  const current = s.plan.id === plan.id;

  if (s.requestedPlanId === plan.id) {
    return (
      <p role="status" className="bg-accent text-accent-foreground flex gap-2 rounded-lg px-3 py-2.5 text-sm">
        <Check aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
        {l.askedText(plan.name)}
      </p>
    );
  }
  if (current && s.plan.state === "ACTIVE") return null;
  return (
    <div className="grid gap-3">
      <FormError message={error} />
      <Button
        type="button"
        variant={variant}
        disabled={pending}
        className="h-auto min-h-10 w-full whitespace-normal"
        onClick={() =>
          startTransition(async () => {
            setError((await choosePlanAction(plan.id)).error);
          })
        }
      >
        {trial ? (current ? l.subscribe(plan.name) : l.switchTo(plan.name)) : l.ask(plan.name)}
      </Button>
    </div>
  );
}
