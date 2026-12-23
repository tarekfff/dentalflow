import { Suspense } from "react";
import type { Metadata } from "next";
import { yearlyPrice, type PlanState } from "@dentalflow/validation";
import { ChoosePlan } from "@/components/plans/choose-plan";
import { endedText } from "@/components/plans/plan-banner";
import { planLines } from "@/components/plans/plan-lines";
import { PlanList } from "@/components/plans/plan-list";
import { StatusPill } from "@/components/status-pill";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay, lastDayBefore } from "@/lib/dates";
import { formatMoney } from "@/lib/numbers";
import { requireSession } from "@/lib/session";
import { getSubscription } from "@/lib/subscription";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { PLAN_STATE_STYLE } from "@/components/plans/plan-state";

export const metadata: Metadata = { title: t.plans.title };

const l = t.plans;

export default function PlanPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Plan />
    </Suspense>
  );
}

async function Plan() {
  const { user } = await requireSession();
  const s = await getSubscription();
  const { plan, offer, used } = s;
  const owner = user.role === "OWNER";
  const tz = user.organization.timezone;
  const day = plan.endsAt ? formatDay(lastDayBefore(plan.endsAt, tz)) : null;
  const until: Record<PlanState, string> = {
    TRIAL: day ? l.trialUntil(day) : "",
    ACTIVE: day ? l.activeUntil(day) : l.activeNoEnd,
    EXPIRED: plan.state === "EXPIRED" ? `${endedText(s, tz)} ${l.readOnly}` : "",
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <Card data-testid="current-plan">
        <CardHeader>
          <CardTitle className="text-xl">{l.name(plan.name)}</CardTitle>
          <CardDescription>{until[plan.state]}</CardDescription>
          <CardAction>
            <StatusPill className={PLAN_STATE_STYLE[plan.state]}>{l.states[plan.state]}</StatusPill>
          </CardAction>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Usage label={l.usedDentists} used={used.dentists} max={plan.maxDentists} />
            <Usage label={l.usedReceptionists} used={used.receptionists} max={plan.maxReceptionists} />
          </dl>
          <p className="text-muted-foreground mt-4 text-sm">{l.usedNote}</p>
        </CardContent>
      </Card>

      <section className="grid gap-4">
        <div className="grid gap-1">
          <h2 className="text-xl font-bold tracking-tight">{l.compare}</h2>
          <p className="text-muted-foreground text-sm">
            {!owner ? l.ownerDecides : plan.state === "TRIAL" ? l.trialSwitchNote : l.askNote}
          </p>
        </div>
        <ul className="grid items-start gap-4 lg:grid-cols-3">
          {offer.plans.map((p, i) => {
            const current = p.id === plan.id;
            const list = planLines(offer, i);
            return (
              <li
                key={p.id}
                data-testid={`choose-${p.id}`}
                className={cn(
                  "bg-card shadow-surface grid gap-5 rounded-2xl border p-6",
                  current && "border-primary ring-primary ring-1",
                )}
              >
                <div className="grid gap-1">
                  <h3 className="flex flex-wrap items-center justify-between gap-2 text-lg font-bold">
                    {p.name}
                    {current ? <span className="text-primary font-sans text-sm font-medium">{l.current}</span> : null}
                  </h3>
                  <p className="text-muted-foreground text-sm">{l.dentists(p.maxDentists)}</p>
                </div>
                <p className="grid gap-1">
                  <span className="font-display text-3xl leading-none font-bold tracking-tight tabular-nums">
                    {formatMoney(p.monthlyPrice)}
                    <span className="text-muted-foreground font-sans text-sm font-normal tracking-normal">
                      {" "}
                      {l.perMonth}
                    </span>
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {t.landing.pricing.orYearly(formatMoney(yearlyPrice(p, offer.yearlyFreeMonths)))}
                  </span>
                </p>
                {owner ? <ChoosePlan plan={p} subscription={s} variant={current ? "outline" : "default"} /> : null}
                <div className="grid gap-3 border-t pt-5 text-sm">
                  <p className="font-semibold">{list.intro}</p>
                  <PlanList {...list} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Usage({ label, used, max }: { label: string; used: number; max: number | null }) {
  return (
    <div className="bg-muted grid gap-2 rounded-xl px-4 py-3">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <dt className="font-medium">{label}</dt>
        <dd className="tabular-nums">{l.used(used, max)}</dd>
      </div>
      {max === null ? null : (
        <span aria-hidden className="bg-card h-2 overflow-hidden rounded-full">
          <span
            className={cn("block h-full rounded-full", used > max ? "bg-destructive" : "bg-primary")}
            style={{ width: `${Math.min(1, used / max) * 100}%` }}
          />
        </span>
      )}
    </div>
  );
}
