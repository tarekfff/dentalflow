"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarClock, Check, Copy, UserRound, X } from "lucide-react";
import { OPEN_STATUSES, formatPhone, type FreeSlotDto, type PublicBookingDto } from "@dentalflow/validation";
import { BookingBar, ROW, RoundIcon, RowContent, ServiceIcon, WIDE_BUTTON } from "@/components/booking/parts";
import { ClockScene, DoneMark } from "@/components/booking/scenes";
import { WhatsappChoice } from "@/components/booking/whatsapp";
import { LogoMark } from "@/components/logo";
import { QrCode, useOrigin } from "@/components/share/qr-code";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { FormError, FormField } from "@/components/form-field";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/dates";
import { t } from "@/i18n/fr";
import { STATUS_BADGE } from "../../../(dashboard)/appointments/status-style";
import { bookingWhatsappAction, cancelBookingAction, rescheduleBookingAction } from "../../actions";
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
  const [whatsappOn, setWhatsappOn] = useState(booking.whatsappPhone !== null);
  const origin = useOrigin();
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

  const fresh = isNew && !cancelled;
  const outline = cn(WIDE_BUTTON, "border-primary/40 bg-transparent shadow-none");

  return (
    <>
      <BookingBar
        title={<span className="line-clamp-2 leading-snug font-semibold text-balance">{booking.clinic.name}</span>}
        end={<LogoMark className="size-10 rounded-full" />}
      />
      {notice ? (
        <p
          role="status"
          className="rounded-2xl bg-emerald-100 px-4 py-3 text-center text-sm font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
        >
          {notice}
        </p>
      ) : null}
      <FormError message={error} />

      <section className="grid gap-6" data-testid="booking-details">
        <div className="grid justify-items-center gap-2 text-center">
          {fresh ? <DoneMark /> : <ClockScene />}
          <h1 className="mt-1 text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">
            {fresh ? t.booking.booked : t.booking.manageTitle}
          </h1>
          <StatusPill className={STATUS_BADGE[booking.status]}>{t.calendar.statuses[booking.status]}</StatusPill>
          {fresh ? <p className="text-muted-foreground text-sm text-balance">{t.booking.bookedHint}</p> : null}
        </div>
        <ul className="grid gap-2.5">
          <li className={ROW}>
            <RowContent
              arrow={false}
              icon={
                <RoundIcon>
                  <CalendarClock />
                </RoundIcon>
              }
              label={
                <span className="inline-block first-letter:uppercase">
                  {new Date(booking.startsAt).toLocaleDateString("fr-DZ", {
                    timeZone: tz,
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
              }
              value={`${formatTime(booking.startsAt, tz)} - ${formatTime(booking.endsAt, tz)}`}
            />
          </li>
          <li className={ROW}>
            <RowContent
              arrow={false}
              icon={<ServiceIcon service={booking.service} />}
              label={booking.service.name}
              value={t.setup.services.minutes(booking.service.durationMinutes)}
            />
          </li>
          <li className={ROW}>
            <RowContent
              arrow={false}
              icon={
                <RoundIcon>
                  <UserRound />
                </RoundIcon>
              }
              label={booking.dentist.displayName}
              value={booking.clinic.name}
            />
          </li>
        </ul>
      </section>

      {cancelled ? (
        <div className="grid gap-4 text-center">
          <p className="text-muted-foreground">{t.booking.cancelled}</p>
          <Button asChild variant="highlight" className={WIDE_BUTTON}>
            <Link href={`/book/${booking.clinic.slug}`}>
              {t.booking.bookAgain}
              <ArrowRight className="size-5 rtl:rotate-180" />
            </Link>
          </Button>
        </div>
      ) : mode === "view" ? (
        <div className="grid gap-2.5">
          {OPEN_STATUSES.includes(booking.status) && (booking.clinic.whatsapp || booking.whatsappPhone) ? (
            <WhatsappChoice
              on={whatsappOn}
              disabled={pending}
              onChange={(on) => {
                setWhatsappOn(on);
                if (!on && booking.whatsappPhone)
                  run(() => bookingWhatsappAction(token, { whatsappPhone: null }), t.booking.whatsapp.off);
              }}
            >
              <form
                className="grid grid-cols-[1fr_auto] items-end gap-2"
                action={(data) =>
                  run(
                    () => bookingWhatsappAction(token, { whatsappPhone: data.get("whatsappPhone") }),
                    t.booking.whatsapp.saved,
                  )
                }
              >
                <FormField
                  // A saved number comes back as the clinic will read it.
                  key={booking.whatsappPhone}
                  id="whatsapp-phone"
                  name="whatsappPhone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  label={t.booking.whatsapp.number}
                  defaultValue={booking.whatsappPhone ? formatPhone(booking.whatsappPhone) : ""}
                />
                <Button type="submit" variant="outline" disabled={pending}>
                  {t.booking.whatsapp.save}
                </Button>
              </form>
            </WhatsappChoice>
          ) : null}
          {/* Already on the phone? Then there is nothing to scan. */}
          <div className={cn(ROW, "max-md:hidden")} data-testid="booking-qr">
            <QrCode
              value={origin && `${origin}/rdv/${token}`}
              label={t.booking.phoneQrLabel}
              className="w-28 shrink-0"
            />
            <span className="grid gap-1">
              <span className="font-semibold">{t.booking.phoneQrTitle}</span>
              <span className="text-muted-foreground text-sm">{t.booking.phoneQrText}</span>
            </span>
          </div>
          {fresh ? (
            <Button
              variant="highlight"
              className={WIDE_BUTTON}
              onClick={async () => {
                const url = window.location.href.replace(/\?.*$/, "");
                await navigator.clipboard?.writeText(url).catch(() => undefined);
                setCopied(true);
              }}
            >
              {copied ? t.booking.copied : t.booking.copyLink}
              {copied ? <Check className="size-5" /> : <Copy className="size-5" />}
            </Button>
          ) : null}
          {booking.canChange ? (
            <>
              <Button variant="outline" className={outline} onClick={() => setMode("reschedule")}>
                <CalendarClock className="size-5" />
                {t.booking.reschedule}
              </Button>
              <Button
                variant="ghost"
                className={cn(WIDE_BUTTON, "text-destructive hover:text-destructive")}
                onClick={() => setMode("cancel")}
              >
                <X className="size-5" />
                {t.booking.cancel}
              </Button>
            </>
          ) : (
            <p className="text-muted-foreground text-center text-sm">{t.booking.tooLate}</p>
          )}
        </div>
      ) : mode === "cancel" ? (
        <div className="bg-card shadow-surface grid gap-2.5 rounded-3xl p-5 text-center">
          <p className="mb-2 text-lg font-semibold text-balance">{t.booking.cancelConfirm}</p>
          <Button
            variant="destructive"
            className={WIDE_BUTTON}
            disabled={pending}
            onClick={() => run(() => cancelBookingAction(token))}
          >
            {t.booking.confirmCancel}
          </Button>
          <Button variant="outline" className={outline} onClick={() => setMode("view")}>
            {t.booking.keep}
          </Button>
        </div>
      ) : (
        <section className="grid gap-5">
          <h2 className="text-center text-xl font-semibold tracking-tight">{t.booking.rescheduleTitle}</h2>
          <SlotPicker
            slug={booking.clinic.slug}
            serviceId={booking.service.id}
            dentistId={booking.dentist.id}
            today={today}
            timeZone={tz}
            selected={slot}
            onSelect={setSlot}
          />
          <div className="grid gap-2.5">
            <Button
              variant="highlight"
              className={WIDE_BUTTON}
              disabled={!slot || pending}
              onClick={() =>
                slot && run(() => rescheduleBookingAction(token, { startsAt: slot.startsAt }), t.booking.rescheduled)
              }
            >
              {t.booking.confirmReschedule}
              <Check className="size-5" />
            </Button>
            <Button variant="outline" className={outline} onClick={() => setMode("view")}>
              {t.booking.back}
            </Button>
          </div>
        </section>
      )}
    </>
  );
}
