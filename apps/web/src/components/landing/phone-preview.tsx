import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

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

/** A still of the online booking page on a phone. Decorative. */
export function PhonePreview() {
  return (
    <div
      aria-hidden
      className="bg-foreground shadow-raised mx-auto w-[19rem] max-w-full rounded-[2.75rem] p-2.5 text-start select-none"
    >
      <div className="bg-background text-foreground relative isolate overflow-hidden rounded-[2.2rem]">
        <div className="bg-ink absolute inset-x-0 top-0 -z-10 h-44" />
        <div className="mx-auto mt-2.5 h-5 w-20 rounded-full bg-black/60" />
        <div className="text-ink-foreground px-5 pt-5 pb-4">
          <p className="font-display text-lg font-bold">Cabinet El Djazair</p>
          <p className="text-ink-muted text-xs">{t.booking.subtitle}</p>
        </div>
        <div className="bg-card shadow-surface mx-3 mb-4 grid gap-4 rounded-2xl border p-4">
          <div className="grid gap-2">
            <span className="text-muted-foreground text-xs">{t.booking.step(3, 4)}</span>
            <span className="bg-secondary h-1.5 overflow-hidden rounded-full">
              <span className="bg-primary block h-full w-3/4 rounded-full" />
            </span>
          </div>
          <p className="font-display text-sm font-bold">{t.booking.chooseSlot}</p>
          <div className="grid grid-cols-5 gap-1.5">
            {DAYS.map(([day, n]) => (
              <span
                key={day}
                className={cn(
                  "flex flex-col items-center rounded-lg border py-1.5 text-[0.6875rem]",
                  n === "6" && "border-primary bg-primary text-primary-foreground",
                )}
              >
                {day}
                <span className="font-display text-sm font-bold">{n}</span>
              </span>
            ))}
          </div>
          {(["morning", "afternoon"] as const).map((part) => (
            <div key={part} className="grid gap-2">
              <span className="text-muted-foreground text-xs font-medium">{t.booking[part]}</span>
              <div className="grid grid-cols-3 gap-1.5">
                {SLOTS[part].map((slot) => (
                  <span
                    key={slot}
                    className={cn(
                      "rounded-lg border py-2 text-center text-xs font-medium tabular-nums",
                      slot === "09:30" && "border-primary bg-primary text-primary-foreground",
                    )}
                  >
                    {slot}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
