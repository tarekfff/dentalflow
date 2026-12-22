"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, Copy, XCircle } from "lucide-react";
import type { FreeSlotDto, PublicBookingDto } from "@dentalflow/validation";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormError } from "@/components/form-field";
import { formatTime } from "@/lib/dates";
import { t } from "@/i18n/fr";
import { STATUS_BADGE } from "../../../(dashboard)/appointments/status-style";
import { cancelBookingAction, rescheduleBookingAction } from "../../actions";
import { SlotPicker } from "../../slot-picker";

type Mode = "view" | "reschedule" | "cancel";

export function ManageBooking({
  token,
  booking,
  isNew,
  today,
}: {
  token: string;
  booking: PublicBookingDto;
  isNew: boolean;
  today: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("view");
  const [slot, setSlot] = useState<FreeSlotDto | null>(null);
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const tz = booking.clinic.timezone;
  const cancelled = booking.status === "CANCELLED";

  const run = (action: () => Promise<{ ok?: boolean; error?: string }>, success?: string) =>
    startTransition(async () => {
      setError(undefined);
      const result = await action();
      if (!result.ok) return setError(result.error);
      setMode("view");
      setSlot(null);
      setNotice(success);
      router.refresh();
    });

  return (
    <>
      {isNew && !cancelled ? (
        <div className="grid gap-3 rounded-2xl bg-emerald-50 p-5 text-sm text-emerald-950 shadow-raised dark:bg-emerald-950 dark:text-emerald-100">
          <p className="font-display flex items-center gap-2 text-lg font-bold">
            <CheckCircle2 className="size-6 text-emerald-600 dark:text-emerald-400" />
            {t.booking.booked}
          </p>
          <p>{t.booking.bookedHint}</p>
          <Button
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={async () => {
              const url = window.location.href.replace(/\?.*$/, "");
              await navigator.clipboard?.writeText(url).catch(() => undefined);
              setCopied(true);
            }}
          >
            <Copy />
            {copied ? t.booking.copied : t.booking.copyLink}
          </Button>
        </div>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
        >
          {notice}
        </p>
      ) : null}
      <FormError message={error} />

      <Card data-testid="booking-details">
        <CardHeader>
          <CardTitle className="text-lg">{t.booking.manageTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3.5 text-sm">
            <Row label={t.booking.when}>
              <span className="inline-block font-semibold first-letter:uppercase">
                {new Date(booking.startsAt).toLocaleDateString("fr-DZ", {
                  timeZone: tz,
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}{" "}
                · {formatTime(booking.startsAt, tz)}
              </span>
            </Row>
            <Row label={t.booking.service}>{booking.service.name}</Row>
            <Row label={t.booking.dentist}>{booking.dentist.displayName}</Row>
            <Row label={t.booking.clinic}>{booking.clinic.name}</Row>
            <Row label={t.booking.statusLabel}>
              <StatusPill className={STATUS_BADGE[booking.status]}>{t.calendar.statuses[booking.status]}</StatusPill>
            </Row>
          </dl>
        </CardContent>
      </Card>

      {cancelled ? (
        <div className="grid gap-3 text-center text-sm">
          <p className="text-muted-foreground">{t.booking.cancelled}</p>
          <Button asChild variant="outline">
            <Link href={`/book/${booking.clinic.slug}`}>{t.booking.bookAgain}</Link>
          </Button>
        </div>
      ) : !booking.canChange ? (
        <p className="text-muted-foreground text-center text-sm">{t.booking.tooLate}</p>
      ) : mode === "view" ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setMode("reschedule")}>
            <CalendarClock />
            {t.booking.reschedule}
          </Button>
          <Button variant="outline" size="lg" className="text-destructive" onClick={() => setMode("cancel")}>
            <XCircle />
            {t.booking.cancel}
          </Button>
        </div>
      ) : mode === "cancel" ? (
        <Card>
          <CardContent className="grid gap-3 text-sm">
            <p>{t.booking.cancelConfirm}</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setMode("view")}>
                {t.booking.keep}
              </Button>
              <Button variant="destructive" disabled={pending} onClick={() => run(() => cancelBookingAction(token))}>
                {t.booking.confirmCancel}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="grid gap-4">
            <h2 className="text-lg font-bold tracking-tight">{t.booking.rescheduleTitle}</h2>
            <SlotPicker
              slug={booking.clinic.slug}
              serviceId={booking.service.id}
              dentistId={booking.dentist.id}
              today={today}
              timeZone={tz}
              selected={slot}
              onSelect={setSlot}
            />
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setMode("view")}>
                {t.booking.back}
              </Button>
              <Button
                disabled={!slot || pending}
                onClick={() =>
                  slot && run(() => rescheduleBookingAction(token, { startsAt: slot.startsAt }), t.booking.rescheduled)
                }
              >
                {t.booking.confirmReschedule}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-end">{children}</dd>
    </div>
  );
}
