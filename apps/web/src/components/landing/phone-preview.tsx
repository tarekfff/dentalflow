import type { ReactNode } from "react";
import { ArrowRight, CalendarClock, ChevronLeft, Copy, Mail } from "lucide-react";
import { BAR_BUTTON, BookingBar, ROW, RoundIcon, RowContent, ServiceIcon } from "@/components/booking/parts";
import { ClockScene, DoneMark } from "@/components/booking/scenes";
import { LogoMark } from "@/components/logo";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

const l = t.landing.booking.phone;

const DAYS = [
  ["Dim", "3"],
  ["Lun", "4"],
  ["Mar", "5"],
  ["Mer", "6"],
  ["Jeu", "7"],
];
const SLOTS = ["09:00", "09:30", "10:15", "11:00", "11:30", "12:00"];
const PILL =
  "bg-highlight text-highlight-foreground flex h-12 items-center justify-center gap-2 rounded-full font-medium";

/**
 * Two stills of the online booking on a phone, choosing a time then the confirmation, and the
 * reminder that follows. Built from the booking pages' own parts. Decorative.
 */
export function PhonePreview() {
  return (
    <div
      aria-hidden
      className="text-foreground mx-auto flex w-full max-w-72 flex-col text-start [--muted-foreground:oklch(0.5_0.022_215)] select-none xl:max-w-none xl:flex-row xl:items-start xl:justify-between"
    >
      <Phone>
        <Bar step={3} />
        <ClockScene className="mt-3 h-24 shrink-0" />
        <p className="font-display text-center text-xl leading-tight font-semibold text-balance">
          {t.booking.chooseSlot}
        </p>
        <div className="mt-4 grid grid-cols-5 gap-1.5">
          {DAYS.map(([day, n]) => (
            <span
              key={day}
              className={cn(
                "bg-card shadow-surface flex flex-col items-center rounded-xl py-1.5 text-[0.6875rem]",
                n === "6" && "bg-primary text-primary-foreground",
              )}
            >
              {day}
              <span className="font-display text-base font-bold">{n}</span>
            </span>
          ))}
        </div>
        <p className="mt-4 mb-2 text-xs font-semibold">{t.booking.morning}</p>
        <div className="grid grid-cols-3 gap-2">
          {SLOTS.map((slot) => (
            <span
              key={slot}
              className="bg-card shadow-surface relative rounded-full py-2 text-center text-xs font-semibold tabular-nums"
            >
              {slot}
              {slot === "09:30" && (
                <>
                  <span className="in-pop bg-primary text-primary-foreground absolute inset-0 rounded-full py-2 [--wait:1100ms]">
                    {slot}
                  </span>
                  {/* The finger: only seen while it taps. */}
                  <span className="in-tap bg-highlight absolute inset-0 m-auto size-9 rounded-full opacity-0 [--wait:700ms]" />
                </>
              )}
            </span>
          ))}
        </div>
        <span className={cn(PILL, "mt-auto")}>
          {t.booking.next}
          <ArrowRight className="size-4.5" />
        </span>
      </Phone>

      <div className="flex flex-col xl:w-64">
        <div className="in-drop bg-card shadow-raised relative mx-auto -mt-6 flex w-[calc(100%+1rem)] items-start gap-3 self-center rounded-3xl p-4 [--wait:1900ms] max-xl:-ms-2 xl:mt-0 xl:mb-6 xl:w-full">
          <span className="bg-highlight text-highlight-foreground flex size-10 shrink-0 items-center justify-center rounded-full">
            <Mail className="size-5" strokeWidth={2.25} />
          </span>
          <span className="grid min-w-0 gap-0.5">
            <span className="text-muted-foreground text-xs">{l.reminder.from}</span>
            <span className="text-sm leading-snug font-semibold text-balance">{l.reminder.title}</span>
          </span>
        </div>
        <Phone className="max-xl:hidden">
          <Bar />
          <span className="in-pop mt-8 self-center [--wait:1500ms]">
            <DoneMark />
          </span>
          <p className="font-display mt-3 text-center text-xl leading-tight font-semibold text-balance">
            {t.booking.booked}
          </p>
          <div className="mt-6 grid gap-2.5 text-sm">
            <span className={cn(ROW, "p-3")}>
              <RowContent
                arrow={false}
                icon={
                  <RoundIcon>
                    <CalendarClock />
                  </RoundIcon>
                }
                label={l.when}
                value={l.time}
              />
            </span>
            <span className={cn(ROW, "p-3")}>
              <RowContent
                arrow={false}
                icon={<ServiceIcon service={{ name: l.service }} />}
                label={l.service}
                value={t.setup.services.minutes(45)}
              />
            </span>
          </div>
          <span className={cn(PILL, "mt-auto")}>
            {t.booking.copyLink}
            <Copy className="size-4.5" />
          </span>
        </Phone>
      </div>
    </div>
  );
}

function Bar({ step }: { step?: number }) {
  return (
    <div className="text-[0.8125rem] tracking-tight">
      <BookingBar
        title={<span className="truncate font-semibold">{l.clinic}</span>}
        step={step}
        steps={4}
        start={
          step ? (
            <span className={cn(BAR_BUTTON, "size-9")}>
              <ChevronLeft className="size-4.5" />
            </span>
          ) : null
        }
        end={<LogoMark className="size-9 rounded-full" />}
      />
    </div>
  );
}

/** A slim phone: thin dark edge, status bar, home line. */
export function Phone({
  className,
  screenClassName,
  children,
}: {
  className?: string;
  screenClassName?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "shadow-raised w-full rounded-[2.75rem] bg-[#0b1113] p-1.5 ring-1 ring-[#7d8b8f] xl:w-64",
        className,
      )}
    >
      <div
        className={cn(
          "bg-muted flex h-[36rem] flex-col overflow-hidden rounded-[2.4rem] px-4 pb-2",
          screenClassName,
        )}
      >
        <div className="flex h-11 shrink-0 items-center justify-between px-2.5 pt-1 text-xs font-semibold tabular-nums">
          9:41
          <svg viewBox="0 0 58 12" className="h-3" fill="currentColor">
            <path d="M0 8h3v4H0zM4.5 6h3v6h-3zM9 3h3v9H9zM13.5 0h3v12h-3z" />
            <path d="M27.5 2c2.8 0 5.3 1.1 7.1 3l1.3-1.400A11.8 11.8 0 0 0 27.5 0c-3.3 0-6.3 1.3-8.4 3.600L20.4 5a9.9 9.9 0 0 1 7.1-3Zm0 4.200c1.6 0 3 .6 4.1 1.700l1.4-1.400a7.8 7.8 0 0 0-11 0l1.4 1.400a5.8 5.8 0 0 1 4.1-1.700Zm0 5.8 2.6-2.700a3.7 3.7 0 0 0-5.2 0Z" />
            <rect x="40" width="15" height="12" rx="3" />
            <rect x="56" y="4" width="2" height="4" rx="1" />
          </svg>
        </div>
        {children}
        <span className="bg-foreground mx-auto mt-3 h-1 w-24 shrink-0 rounded-full" />
      </div>
    </div>
  );
}
