import type { CSSProperties } from "react";
import { PersonAvatar } from "@/components/person-avatar";
import { cn } from "@/lib/utils";

const START = 9 * 60;
const END = 12 * 60;
const PX = 2;

// Made-up people: the page says so next to the preview.
const COLUMNS = [
  {
    dentist: "Dr Benali",
    color: "#2563eb",
    visits: [
      { at: 540, min: 45, name: "Asma Mansouri", service: "Détartrage" },
      { at: 630, min: 60, name: "Riad Hamidi", service: "Plombage" },
    ],
  },
  {
    dentist: "Dr Saadi",
    color: "#db2777",
    visits: [
      { at: 570, min: 60, name: "Mehdi Djebbar", service: "Blanchiment" },
      { at: 660, min: 45, name: "Nassim Larbi", service: "Consultation" },
    ],
  },
  {
    dentist: "Dr Haddad",
    color: "#0d9488",
    visits: [{ at: 600, min: 60, name: "Sarah Rahmani", service: "Couronne" }],
  },
];

const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const top = (minute: number) => (minute - START) * PX;

/** A simplified still of the day calendar: few visits, large text. Decorative. */
export function DayPreview({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "bg-card text-foreground shadow-raised overflow-hidden rounded-3xl border text-start select-none",
        className,
      )}
    >
      <div className="flex">
        <div className="w-14 shrink-0 sm:w-20">
          <div className="h-16 border-b sm:h-20" />
          <div className="relative" style={{ height: top(END) }}>
            {[600, 660].map((m) => (
              <span
                key={m}
                className="text-muted-foreground absolute end-2 -translate-y-1/2 text-xs tabular-nums sm:end-4 sm:text-sm"
                style={{ top: top(m) }}
              >
                {clock(m)}
              </span>
            ))}
          </div>
        </div>
        {COLUMNS.map((column, i) => (
          <div key={column.dentist} className={cn("min-w-0 flex-1", i === 2 && "max-md:hidden")}>
            <div className="flex h-16 items-center gap-3 border-b px-2 sm:h-20 sm:px-3">
              <PersonAvatar name={column.dentist} color={column.color} className="size-10 text-sm max-sm:hidden" />
              <span className="truncate font-semibold sm:text-lg">{column.dentist}</span>
            </div>
            <div className="relative" style={{ height: top(END) }}>
              {[600, 660].map((m) => (
                <div key={m} className="border-border/60 absolute inset-x-0 border-t" style={{ top: top(m) }} />
              ))}
              {column.visits.map((v, n) => (
                <div
                  key={v.name}
                  className="in-pop absolute inset-x-1 flex flex-col justify-center gap-0.5 overflow-hidden rounded-2xl px-3 sm:inset-x-2 sm:px-5"
                  style={
                    {
                      "--i": i + n * 3,
                      top: top(v.at) + 4,
                      height: v.min * PX - 8,
                      backgroundColor: `color-mix(in oklab, ${column.color} 12%, var(--card))`,
                    } as CSSProperties
                  }
                >
                  <span className="truncate text-sm font-semibold sm:text-base">{v.name}</span>
                  <span className="text-muted-foreground truncate text-sm">{v.service}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
