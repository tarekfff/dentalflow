import type { CSSProperties } from "react";
import type { AppointmentStatus } from "@dentalflow/validation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { VisitCard, visitColors } from "@/components/calendar/visit-card";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

const START = 9 * 60;
const END = 12 * 60 + 30;
const NOW = 10 * 60 + 40;
const PX = 1.8;
const HOURS = [600, 660, 720];

type Visit = { at: number; min: number; name: string; service: string; status: AppointmentStatus };

// Made-up people: the page says so next to the preview.
const WEEK: { day: string; number: number; visits: Visit[] }[] = [
  {
    day: "Dim.",
    number: 3,
    visits: [
      { at: 555, min: 60, name: "Asma Mansouri", service: "Blanchiment", status: "COMPLETED" },
      { at: 660, min: 45, name: "Omar Kaci", service: "Détartrage", status: "COMPLETED" },
    ],
  },
  {
    day: "Lun.",
    number: 4,
    visits: [
      { at: 570, min: 45, name: "Riad Hamidi", service: "Détartrage", status: "COMPLETED" },
      { at: 645, min: 60, name: "Sarah Rahmani", service: "Couronne", status: "ARRIVED" },
    ],
  },
  {
    day: "Mar.",
    number: 5,
    visits: [
      { at: 545, min: 30, name: "Nadia Cherif", service: "Consultation", status: "CONFIRMED" },
      { at: 600, min: 60, name: "Mehdi Djebbar", service: "Plombage", status: "CONFIRMED" },
    ],
  },
  {
    day: "Mer.",
    number: 6,
    visits: [
      { at: 570, min: 45, name: "Lina Meziane", service: "Détartrage", status: "CONFIRMED" },
      { at: 675, min: 60, name: "Imane Ouali", service: "Contrôle", status: "PENDING" },
    ],
  },
  {
    day: "Jeu.",
    number: 7,
    visits: [{ at: 615, min: 60, name: "Nassim Larbi", service: "Extraction", status: "PENDING" }],
  },
];
const TODAY = 1;

const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const top = (minute: number) => (minute - START) * PX;

/** A still of the week calendar, with the calendar's own cards. Decorative. */
export function CalendarPreview({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "product-ui bg-card text-foreground shadow-raised overflow-hidden rounded-3xl border text-start select-none",
        className,
      )}
    >
      <div className="flex items-center gap-3 border-b px-4 py-3.5 sm:px-6 sm:py-4">
        <span className="flex size-8 items-center justify-center rounded-full border">
          <ChevronLeft className="size-4" />
        </span>
        <span className="font-display font-bold sm:text-lg">{t.landing.agenda.month}</span>
        <span className="flex size-8 items-center justify-center rounded-full border">
          <ChevronRight className="size-4" />
        </span>
        <span className="bg-primary text-primary-foreground ms-auto flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium max-sm:hidden">
          <Plus className="size-4" />
          {t.calendar.book}
        </span>
      </div>
      <div className="flex">
        <div className="w-14 shrink-0 sm:w-18">
          <div className="h-17 border-b" />
          <div className="relative" style={{ height: top(END) }}>
            {HOURS.map((m) => (
              <span
                key={m}
                className="absolute end-2 -translate-y-1/2 text-xs font-medium tabular-nums sm:end-3 sm:text-[0.8125rem]"
                style={{ top: top(m) }}
              >
                {clock(m)}
              </span>
            ))}
          </div>
        </div>
        {WEEK.map((column, i) => (
          <div
            key={column.day}
            className={cn("min-w-0 flex-1 border-s", i > 1 && "max-sm:hidden", i > 2 && "max-md:hidden")}
          >
            <div
              className={cn(
                "text-muted-foreground flex h-17 flex-col items-center justify-center gap-0.5 border-b text-xs font-medium",
                i === TODAY && "border-b-primary from-card to-accent text-foreground bg-linear-to-b",
              )}
            >
              <span
                className={cn(
                  "flex size-8 items-center justify-center rounded-full text-base font-semibold tabular-nums",
                  i === TODAY && "bg-primary text-primary-foreground",
                )}
              >
                {column.number}
              </span>
              {column.day}
            </div>
            <div className="relative" style={{ height: top(END) }}>
              {HOURS.map((m) => (
                <div key={m} className="border-border/70 absolute inset-x-0 border-t" style={{ top: top(m) }} />
              ))}
              {column.visits.map((v, n) => (
                <div
                  key={v.name}
                  className="in-pop absolute inset-x-1 overflow-hidden rounded-xl sm:inset-x-1.5"
                  style={
                    {
                      "--i": i + n * 3,
                      top: top(v.at) + 1,
                      height: v.min * PX - 3,
                      ...visitColors({ name: v.service }),
                    } as CSSProperties
                  }
                >
                  <VisitCard
                    patient={v.name}
                    service={{ name: v.service }}
                    time={`${clock(v.at)} - ${clock(v.at + v.min)}`}
                    status={v.status}
                    height={v.min * PX - 3}
                  />
                </div>
              ))}
              {i === TODAY ? (
                <div className="bg-highlight absolute inset-x-0 h-0.5 -translate-y-1/2" style={{ top: top(NOW) }}>
                  <span className="bg-highlight absolute -start-1 top-1/2 size-2.5 -translate-y-1/2 rounded-full" />
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
