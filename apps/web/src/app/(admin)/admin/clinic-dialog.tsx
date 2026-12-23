"use client";

import { useId, useState, useTransition } from "react";
import {
  addDays,
  zonedDate,
  zonedTimeToUtc,
  type AdminClinicDto,
  type PlanDto,
  type PlanStatus,
} from "@dentalflow/validation";
import { FormError, FormField } from "@/components/form-field";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { lastDayBefore } from "@/lib/dates";
import { formatMoney } from "@/lib/numbers";
import { t } from "@/i18n/fr";
import { saveSubscriptionAction } from "./actions";

const l = t.admin.dialog;

/** "2027-01-31" and 1 month: "2027-02-28". */
function addMonths(day: string, months: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const lastOfMonth = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastOfMonth))).toISOString().slice(0, 10);
}

export function ClinicDialog({ clinic: c, plans }: { clinic: AdminClinicDto; plans: PlanDto[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={c.requestedPlanId ? "default" : "outline"} size="sm" aria-label={t.admin.manageClinic(c.name)}>
          {t.admin.manage}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-dvh grid-cols-[minmax(0,1fr)] overflow-y-auto">
        {/* Mounted when it opens, so it starts from the clinic as it is now. */}
        <ClinicForm clinic={c} plans={plans} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ClinicForm({ clinic: c, plans, onDone }: { clinic: AdminClinicDto; plans: PlanDto[]; onDone: () => void }) {
  const uid = useId();
  const asked = plans.find((p) => p.id === c.requestedPlanId);
  const today = zonedDate(new Date(), c.timezone);
  const currentEnd = c.endsAt ? lastDayBefore(c.endsAt, c.timezone) : "";
  // An answer to a request most likely starts a paid month.
  const [planId, setPlanId] = useState(asked?.id ?? c.planId);
  const [status, setStatus] = useState<PlanStatus>(asked ? "ACTIVE" : c.status);
  const [lastDay, setLastDay] = useState(asked ? addMonths(today, 1) : currentEnd);
  const [error, setError] = useState<string>();
  const [endMissing, setEndMissing] = useState(false);
  const [pending, startTransition] = useTransition();

  const extend = (months: number) => setLastDay(addMonths(lastDay > today ? lastDay : today, months));

  return (
    <form
      noValidate
      className="grid grid-cols-[minmax(0,1fr)] gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        setEndMissing(status === "TRIAL" && !lastDay);
        if (status === "TRIAL" && !lastDay) return;
        startTransition(async () => {
          const result = await saveSubscriptionAction(c.id, {
            planId,
            status,
            // Through the whole of the last day, where the clinic is.
            endsAt: lastDay ? zonedTimeToUtc(addDays(lastDay, 1), 0, c.timezone).toISOString() : null,
          });
          setError(result.error);
          if (result.ok) onDone();
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>{c.name}</DialogTitle>
        <DialogDescription>
          {asked ? t.admin.asks(asked.name) : [c.owner?.name, c.owner?.email].filter(Boolean).join(", ")}
        </DialogDescription>
      </DialogHeader>
      <FormError message={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor={`${uid}-plan`}>{l.plan}</Label>
          <NativeSelect id={`${uid}-plan`} value={planId} onChange={(e) => setPlanId(e.target.value)}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatMoney(p.monthlyPrice)})
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${uid}-status`}>{l.status}</Label>
          <NativeSelect id={`${uid}-status`} value={status} onChange={(e) => setStatus(e.target.value as PlanStatus)}>
            <option value="TRIAL">{l.trial}</option>
            <option value="ACTIVE">{l.active}</option>
          </NativeSelect>
        </div>
      </div>
      <div className="grid gap-3">
        <FormField
          id={`${uid}-end`}
          type="date"
          label={status === "TRIAL" ? l.trialEnd : l.paidEnd}
          value={lastDay}
          onChange={(e) => setLastDay(e.target.value)}
          error={endMissing ? { message: l.endNeeded } : undefined}
          hint={status === "TRIAL" ? l.endNote : `${l.noEnd} ${l.endNote}`}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => extend(1)}>
            + {l.addMonth}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => extend(12)}>
            + {l.addYear}
          </Button>
          {status === "ACTIVE" && lastDay ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setLastDay("")}>
              {l.clear}
            </Button>
          ) : null}
        </div>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t.setup.cancel}
        </Button>
        <Button type="submit" disabled={pending}>
          {l.save}
        </Button>
      </DialogFooter>
    </form>
  );
}
