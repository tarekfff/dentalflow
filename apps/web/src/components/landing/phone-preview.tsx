import { BatteryFull, ChevronLeft, Mail, SignalHigh, Wifi } from "lucide-react";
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
const SLOTS = {
  morning: ["09:00", "09:30", "10:15", "11:00", "11:30", "12:00"],
  afternoon: ["14:00", "14:45", "15:30"],
};

/** A still of the online booking page on a phone, and the reminder that follows. Decorative. */
export function PhonePreview() {
  return (
    <div aria-hidden className="text-foreground relative mx-auto w-80 max-w-full text-start select-none lg:me-4">
      {/* Side buttons: volume on one edge, power on the other. */}
      <span className="absolute top-32 -left-[3px] h-8 w-1 rounded-l bg-[#59666a]" />
      <span className="absolute top-44 -left-[3px] h-14 w-1 rounded-l bg-[#59666a]" />
      <span className="absolute top-60 -left-[3px] h-14 w-1 rounded-l bg-[#59666a]" />
      <span className="absolute top-48 -right-[3px] h-20 w-1 rounded-r bg-[#59666a]" />

      <div className="shadow-raised rounded-[3.5rem] bg-linear-135 from-[#aab5b8] via-[#4c595d] to-[#8d999d] p-[3px]">
        <div className="rounded-[3.32rem] bg-[#080c0d] p-[9px]">
          <div className="bg-background relative flex h-[41.5rem] flex-col overflow-hidden rounded-[2.75rem]">
            <div className="bg-ink text-ink-foreground rounded-b-3xl px-5 pb-5">
              <div className="flex h-13 items-center justify-between px-2 pt-1 text-[0.8125rem] font-semibold tabular-nums">
                9:41
                <span className="absolute top-3 left-1/2 flex h-7 w-24 -translate-x-1/2 items-center justify-end rounded-full bg-black pe-2">
                  <span className="size-3 rounded-full bg-[#101b2c] ring-1 ring-[#1f2d42]" />
                </span>
                <span className="flex items-center gap-1">
                  <SignalHigh className="size-4" strokeWidth={2.75} />
                  <Wifi className="size-3.5" strokeWidth={2.75} />
                  <BatteryFull className="size-5" />
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <span className="bg-ink-raised flex size-9 items-center justify-center rounded-full">
                  <ChevronLeft className="size-5" />
                </span>
                <span className="grid flex-1">
                  <span className="font-display font-bold">{l.clinic}</span>
                  <span className="text-ink-muted text-xs">{t.booking.step(3, 4)}</span>
                </span>
                <LogoMark className="size-9 rounded-xl" />
              </div>
              <div className="mt-4 grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <span key={step} className={cn("h-1 rounded-full", step < 4 ? "bg-highlight" : "bg-ink-raised")} />
                ))}
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-4 px-5 pt-5">
              <div>
                <p className="font-display text-lg leading-snug font-bold text-balance">{t.booking.chooseSlot}</p>
                <p className="text-muted-foreground mt-1 text-[0.8125rem]">{l.choice}</p>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {DAYS.map(([day, n]) => (
                  <span
                    key={day}
                    className={cn(
                      "bg-card shadow-surface text-muted-foreground flex flex-col items-center rounded-2xl py-2 text-[0.6875rem]",
                      n === "6" && "bg-primary text-primary-foreground",
                    )}
                  >
                    {day}
                    <span className={cn("font-display text-foreground text-lg font-bold", n === "6" && "text-inherit")}>
                      {n}
                    </span>
                  </span>
                ))}
              </div>
              {(["morning", "afternoon"] as const).map((part) => (
                <div key={part} className="grid gap-2">
                  <span className="text-[0.8125rem] font-semibold">{t.booking[part]}</span>
                  <div className="grid grid-cols-3 gap-2">
                    {SLOTS[part].map((slot) => (
                      <span
                        key={slot}
                        className="bg-card shadow-surface relative rounded-xl py-2.5 text-center text-[0.8125rem] font-semibold tabular-nums"
                      >
                        {slot}
                        {slot === "09:30" && (
                          <>
                            <span className="in-pop bg-primary text-primary-foreground absolute inset-0 rounded-xl py-2.5 [--wait:1100ms]">
                              {slot}
                            </span>
                            {/* The finger: only seen while it taps. */}
                            <span className="in-tap bg-highlight absolute inset-0 m-auto size-9 rounded-full opacity-0 [--wait:700ms]" />
                          </>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
              <span className="bg-highlight text-highlight-foreground mt-auto rounded-2xl py-3.5 text-center font-semibold">
                {l.next}
              </span>
              <span className="bg-foreground mx-auto mb-2 h-1 w-28 rounded-full" />
            </div>
          </div>
        </div>
      </div>

      <div className="in-drop bg-card shadow-raised relative mx-auto -mt-5 flex w-[calc(100%-1rem)] items-start gap-3 rounded-3xl p-4 [--wait:1700ms] xl:absolute xl:-start-59 xl:bottom-40 xl:mt-0 xl:w-67">
        <span className="bg-highlight text-highlight-foreground flex size-11 shrink-0 items-center justify-center rounded-2xl">
          <Mail className="size-5" strokeWidth={2.25} />
        </span>
        <span className="grid min-w-0 gap-0.5">
          <span className="text-muted-foreground text-xs">{l.reminder.from}</span>
          <span className="leading-snug font-semibold">{l.reminder.title}</span>
          <span className="text-muted-foreground text-sm">{l.reminder.text}</span>
        </span>
      </div>
    </div>
  );
}
