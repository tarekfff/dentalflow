import { STATUS_BADGE } from "@/app/(dashboard)/appointments/status-style";
import { PersonAvatar } from "@/components/person-avatar";
import { StatusPill } from "@/components/status-pill";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

type Visit = { at: number; min: number; name: string; service: string; status: keyof typeof STATUS_BADGE };

const START = 9 * 60;
const END = 13 * 60;
const NOW = 10 * 60 + 40;
const PX = 1.7;

// Made-up people: the page says so next to the preview.
const COLUMNS: { dentist: string; color: string; visits: Visit[] }[] = [
  {
    dentist: "Dr Karim Benali",
    color: "#2563eb",
    visits: [
      { at: 540, min: 45, name: "Asma Mansouri", service: "Détartrage", status: "COMPLETED" },
      { at: 630, min: 45, name: "Riad Hamidi", service: "Plombage", status: "IN_TREATMENT" },
      { at: 700, min: 60, name: "Rania Ferhat", service: "Extraction", status: "CONFIRMED" },
    ],
  },
  {
    dentist: "Dr Lina Saadi",
    color: "#db2777",
    visits: [
      { at: 555, min: 60, name: "Mehdi Djebbar", service: "Blanchiment", status: "COMPLETED" },
      { at: 645, min: 45, name: "Nassim Larbi", service: "Consultation", status: "ARRIVED" },
      { at: 720, min: 45, name: "Sofiane Boudiaf", service: "Contrôle", status: "PENDING" },
    ],
  },
  {
    dentist: "Dr Yasmine Haddad",
    color: "#0d9488",
    visits: [
      { at: 540, min: 60, name: "Leila Hadjadj", service: "Couronne", status: "COMPLETED" },
      { at: 615, min: 45, name: "Sarah Rahmani", service: "Plombage", status: "IN_TREATMENT" },
      { at: 690, min: 45, name: "Meriem Bouzid", service: "Détartrage", status: "CONFIRMED" },
    ],
  },
];

const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const top = (minute: number) => (minute - START) * PX;

/** A still of the day calendar, drawn with the app's own parts. Decorative. */
export function DayPreview({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "bg-card text-foreground shadow-raised overflow-hidden rounded-2xl border text-start select-none",
        className,
      )}
    >
      <div className="flex">
        <div className="w-14 shrink-0 border-e">
          <div className="h-14 border-b" />
          <div className="relative" style={{ height: top(END) }}>
            {[600, 660, 720].map((m) => (
              <span
                key={m}
                className="text-muted-foreground absolute end-2 -translate-y-1/2 text-xs tabular-nums"
                style={{ top: top(m) }}
              >
                {clock(m)}
              </span>
            ))}
            <span
              className="bg-highlight text-highlight-foreground absolute end-1 z-10 -translate-y-1/2 rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums"
              style={{ top: top(NOW) }}
            >
              {clock(NOW)}
            </span>
          </div>
        </div>
        {COLUMNS.map((column, i) => (
          <div
            key={column.dentist}
            className={cn("min-w-0 flex-1 border-e last:border-e-0", i === 2 && "max-md:hidden")}
          >
            <div className="flex h-14 items-center gap-2.5 border-b px-3 text-sm">
              <PersonAvatar name={column.dentist} color={column.color} className="size-8 max-sm:hidden" />
              <span className="truncate font-semibold">{column.dentist}</span>
            </div>
            <div className="relative" style={{ height: top(END) }}>
              {[600, 660, 720].map((m) => (
                <div key={m} className="absolute inset-x-0 border-t" style={{ top: top(m) }} />
              ))}
              <div className="border-highlight absolute inset-x-0 border-t-2" style={{ top: top(NOW) }} />
              {column.visits.map((v) => (
                <div
                  key={v.name}
                  className="absolute inset-x-1 flex flex-col overflow-hidden rounded-lg border-s-[3px] px-2.5 py-1.5 text-xs"
                  style={{
                    top: top(v.at),
                    height: v.min * PX - 3,
                    borderInlineStartColor: column.color,
                    backgroundColor: `color-mix(in oklab, ${column.color} 13%, var(--card))`,
                  }}
                >
                  <span className="truncate text-[0.8125rem] font-semibold">{v.name}</span>
                  <span className="text-muted-foreground truncate tabular-nums">
                    {clock(v.at)} · {v.service}
                  </span>
                  <StatusPill className={cn("mt-auto px-2 py-0.5 text-[0.6875rem]", STATUS_BADGE[v.status])}>
                    {t.calendar.statuses[v.status]}
                  </StatusPill>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
