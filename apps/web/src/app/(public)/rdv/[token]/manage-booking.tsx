"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, Copy, XCircle } from "lucide-react";
import type { FreeSlotDto, PublicBookingDto } from "@dentalflow/validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormError } from "@/components/form-field";
import { formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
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
        <div className="grid gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
          <p className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="size-5" />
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
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
          {notice}
        </p>
      ) : null}
      <FormError message={error} />

      <Card data-testid="booking-details">
        <CardHeader>
          <CardTitle>{t.booking.manageTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm">
            <Row label={t.booking.when}>
              <span className="font-medium capitalize">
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
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", STATUS_BADGE[booking.status])}>
                {t.calendar.statuses[booking.status]}
              </span>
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
          <Button variant="outline" onClick={() => setMode("reschedule")}>
            <CalendarClock />
            {t.booking.reschedule}
          </Button>
          <Button variant="outline" className="text-destructive" onClick={() => setMode("cancel")}>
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
        <section className="grid gap-3">
          <h2 className="text-base font-semibold">{t.booking.rescheduleTitle}</h2>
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
        </section>
      )}
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}
