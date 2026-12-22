"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { formatPhone, OPEN_STATUSES, STATUS_TRANSITIONS, type AppointmentDto } from "@dentalflow/validation";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/form-field";
import { t } from "@/i18n/fr";
import { cancelAppointmentAction, setAppointmentStatusAction } from "./actions";
import { formatTime } from "@/lib/dates";
import { STATUS_BADGE } from "./status-style";
import { AppointmentHistory } from "./appointment-history";

export function AppointmentDialog({
  appointment,
  timeZone,
  onClose,
}: {
  appointment: AppointmentDto | null;
  timeZone: string;
  onClose: () => void;
}) {
  const uid = useId();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const close = () => {
    setCancelling(false);
    setReason("");
    setError(undefined);
    onClose();
  };
  const run = (action: () => Promise<{ ok?: boolean; error?: string }>) =>
    startTransition(async () => {
      const result = await action();
      if (result.ok) close();
      else setError(result.error);
    });

  if (!appointment) return null;
  const a = appointment;
  const day = new Date(a.startsAt).toLocaleDateString("fr-DZ", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const next = STATUS_TRANSITIONS[a.status].filter((s) => s !== "CANCELLED");
  const canCancel = OPEN_STATUSES.includes(a.status);

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {a.patient.firstName} {a.patient.lastName}
          </DialogTitle>
          <DialogDescription>
            {day}, {formatTime(a.startsAt, timeZone)} – {formatTime(a.endsAt, timeZone)}
          </DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <dl className="grid grid-cols-[8rem_1fr] bg-muted items-center gap-x-4 gap-y-2.5 rounded-xl p-4 text-sm">
          <dt className="text-muted-foreground">{t.calendar.statusLabel}</dt>
          <dd>
            <StatusPill className={STATUS_BADGE[a.status]} data-testid="appointment-status">
              {t.calendar.statuses[a.status]}
            </StatusPill>
          </dd>
          <dt className="text-muted-foreground">{t.calendar.service}</dt>
          <dd>{a.service.name}</dd>
          <dt className="text-muted-foreground">{t.calendar.dentist}</dt>
          <dd className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: a.dentist.color }} />
            {a.dentist.displayName}
          </dd>
          <dt className="text-muted-foreground">{t.patients.phone}</dt>
          <dd>
            <a href={`tel:${a.patient.phone}`} className="tabular-nums hover:underline">
              {formatPhone(a.patient.phone)}
            </a>
          </dd>
          {a.whatsappPhone ? (
            <>
              <dt className="text-muted-foreground">{t.calendar.whatsapp}</dt>
              <dd className="tabular-nums">{formatPhone(a.whatsappPhone)}</dd>
            </>
          ) : null}
          {a.notes ? (
            <>
              <dt className="text-muted-foreground">{t.calendar.notes}</dt>
              <dd className="whitespace-pre-wrap">{a.notes}</dd>
            </>
          ) : null}
          {a.cancellationReason ? (
            <>
              <dt className="text-muted-foreground">{t.calendar.cancelReason}</dt>
              <dd>{a.cancellationReason}</dd>
            </>
          ) : null}
        </dl>

        {cancelling ? (
          <div className="grid gap-2">
            <Label htmlFor={`${uid}-reason`}>{t.calendar.cancelReason}</Label>
            <Input id={`${uid}-reason`} value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCancelling(false)}>
                {t.calendar.keep}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={pending}
                onClick={() => run(() => cancelAppointmentAction(a.id, { reason: reason || undefined }))}
              >
                {t.calendar.confirmCancel}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {next.map((status) => (
              <Button
                key={status}
                type="button"
                variant={status === "NO_SHOW" || status === "PENDING" ? "outline" : "default"}
                size="sm"
                disabled={pending}
                onClick={() => run(() => setAppointmentStatusAction(a.id, status))}
              >
                {t.calendar.actions[status as keyof typeof t.calendar.actions]}
              </Button>
            ))}
            {canCancel ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={() => setCancelling(true)}
              >
                {t.calendar.cancel}
              </Button>
            ) : null}
          </div>
        )}

        <AppointmentHistory appointmentId={a.id} timeZone={timeZone} />

        <DialogFooter>
          <Button asChild variant="link" className="px-0">
            <Link href={`/patients/${a.patient.id}`}>{t.calendar.openProfile}</Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
