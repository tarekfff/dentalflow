import type { ReactNode } from "react";
import { ArrowRight, Camera, ChevronLeft, Flashlight, Lock, Mail } from "lucide-react";
import { BAR_BUTTON, BookingBar, WIDE_BUTTON } from "@/components/booking/parts";
import { ClockScene } from "@/components/booking/scenes";
import { LogoMark } from "@/components/logo";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { Phone } from "./phone";

const l = t.landing.booking.phone;

const DAYS = [
  ["Dim", 3],
  ["Lun", 4],
  ["Mar", 5],
  ["Mer", 6],
  ["Jeu", 7],
  ["Ven", 8],
] as const;
const PICKED = { day: 6, slot: "09:30" };
const GROUPS = [
  { label: t.booking.morning, slots: ["08:15", "09:00", "09:30", "10:15", "11:00", "11:15", "11:30", "11:45"] },
  { label: t.booking.afternoon, slots: ["13:30", "14:15", "15:00", "15:45"] },
];

/**
 * Choosing a time on the booking page, then the reminder on the lock screen a day before.
 * The page is drawn with its own parts and sizes. Decorative.
 */
export function PhonePreview() {
  return (
    <div
      aria-hidden
      className="product-ui flex flex-col items-center text-start [--primary:oklch(0.54_0.115_166)] select-none [--muted-foreground:oklch(0.5_0.022_215)] md:flex-row md:items-start md:justify-center md:gap-8 lg:flex-col lg:items-center lg:gap-0 xl:flex-row xl:items-start xl:justify-end xl:gap-7"
    >
      <Phone time="9:41" className="max-[350px]:[--phone:0.62] xl:[--phone:0.68]">
        <BookingPage />
      </Phone>

      {/* One phone only where two do not fit: the reminder then comes as a card. */}
      <div className="in-drop relative z-10 mt-5 w-80 max-w-full [--wait:1900ms] md:max-lg:hidden xl:hidden">
        <Notification className="bg-card shadow-raised text-foreground" />
      </div>
      <Phone
        onDark
        className="max-md:hidden md:mt-16 lg:max-xl:hidden xl:[--phone:0.68]"
        screenClassName="bg-ink bg-[radial-gradient(120%_70%_at_15%_0%,oklch(0.62_0.13_166),transparent_70%),radial-gradient(110%_60%_at_100%_100%,oklch(0.5_0.17_250),transparent_70%)]"
      >
        <LockScreen />
      </Phone>
    </div>
  );
}

/** Step 3 of the booking page, as in booking-wizard.tsx and slot-picker.tsx. */
function BookingPage() {
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-hidden px-4 pt-3">
        <BookingBar
          title={<span className="truncate leading-snug font-semibold">{l.clinic}</span>}
          step={3}
          steps={4}
          start={
            <span className={BAR_BUTTON}>
              <ChevronLeft className="size-5" />
            </span>
          }
          end={<LogoMark className="size-10 rounded-full" />}
        />
        <div className="grid gap-2 text-center">
          <ClockScene className="h-28" />
          <p className="font-display mt-1 text-2xl leading-tight font-semibold tracking-tight">{t.booking.chooseSlot}</p>
          <p className="text-muted-foreground">{l.service}</p>
        </div>
        <div className="grid gap-5">
          <div className="-mx-4 flex gap-2 overflow-hidden px-4 pt-1 pb-3">
            {DAYS.map(([day, n]) => (
              <span
                key={n}
                className={cn(
                  "bg-card shadow-surface flex w-15 shrink-0 flex-col items-center rounded-2xl py-2.5 text-xs",
                  n === PICKED.day && "bg-primary text-primary-foreground",
                  day === "Ven" && "text-muted-foreground",
                )}
              >
                {day}
                <span className="font-display text-lg font-bold tabular-nums">{n}</span>
                {l.month}
              </span>
            ))}
          </div>
          <div className="grid gap-4">
            {GROUPS.map((group) => (
              <div key={group.label} className="grid gap-2">
                <p className="text-sm font-semibold">{group.label}</p>
                <div className="grid grid-cols-4 gap-2">
                  {group.slots.map((slot) => (
                    <Slot key={slot} time={slot} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* The page's own button, then the browser's address bar. */}
      <div className="from-muted via-muted absolute inset-x-0 bottom-0 bg-linear-to-t to-transparent px-4 pt-14 pb-7">
        <span
          className={cn(
            WIDE_BUTTON,
            "bg-highlight text-highlight-foreground flex items-center justify-center gap-2 font-medium",
          )}
        >
          {`${t.booking.next}, ${l.when}`}
          <ArrowRight className="size-5" />
        </span>
        <span className="bg-card shadow-surface mx-auto mt-4 flex h-11 w-72 items-center justify-center gap-1.5 rounded-full text-[15px]">
          <Lock className="text-muted-foreground size-3.5" />
          {t.landing.start.share.link}
        </span>
      </div>
    </>
  );
}

function Slot({ time }: { time: string }) {
  return (
    <span className="bg-card shadow-surface relative flex h-11 items-center justify-center rounded-full text-sm font-semibold tabular-nums">
      {time}
      {time === PICKED.slot && (
        <>
          <span className="in-pop bg-primary text-primary-foreground absolute inset-0 flex items-center justify-center rounded-full [--wait:1100ms]">
            {time}
          </span>
          {/* The finger: only seen while it taps. */}
          <span className="in-tap bg-highlight absolute inset-0 m-auto size-12 rounded-full opacity-0 [--wait:700ms]" />
        </>
      )}
    </span>
  );
}

function LockScreen() {
  const { lock } = l;
  return (
    <div className="flex flex-1 flex-col px-3 text-white">
      <p className="mt-6 text-center text-[22px] font-medium">{lock.date}</p>
      <p className="font-display text-center text-[104px] leading-none font-semibold tracking-tight tabular-nums">
        {lock.time}
      </p>
      <div className="in-drop mt-auto mb-9 [--wait:1700ms]">
        <Notification className="bg-white/85 text-[#10201c]" />
      </div>
      <div className="mb-12 flex justify-between px-9">
        <RoundButton>
          <Flashlight className="size-6" />
        </RoundButton>
        <RoundButton>
          <Camera className="size-6" />
        </RoundButton>
      </div>
    </div>
  );
}

function RoundButton({ children }: { children: ReactNode }) {
  return <span className="flex size-[50px] items-center justify-center rounded-full bg-black/35">{children}</span>;
}

/** The reminder as a phone announces it. The words are the e-mail's own. */
function Notification({ className }: { className: string }) {
  const { mail } = l;
  return (
    <div className={cn("flex items-center gap-3 rounded-[24px] p-3.5 text-[15px] leading-tight", className)}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-linear-to-b from-[#3fb2fb] to-[#1a6ff0] text-white">
        <Mail className="size-6" />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="flex justify-between gap-2">
          <span className="font-semibold">{mail.from}</span>
          <span className="shrink-0 text-[13px] opacity-60">{mail.at}</span>
        </span>
        <span className="font-medium">{mail.subject}</span>
        <span className="opacity-80">{mail.text}</span>
      </span>
    </div>
  );
}
