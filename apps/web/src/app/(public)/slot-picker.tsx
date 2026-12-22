"use client";

import { useEffect, useState } from "react";
import { addDays, isoWeekday, zonedParts, type FreeSlotDto } from "@dentalflow/validation";
import { formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { publicFreeSlotsAction } from "./actions";

const DAYS_AHEAD = 21;

/**
 * Day chips for the next three weeks, then the free times of that day.
 * With no dentist, each time goes to the first free dentist.
 */
export function SlotPicker({
  slug,
  serviceId,
  dentistId,
  today,
  timeZone,
  selected,
  onSelect,
}: {
  slug: string;
  serviceId: string;
  dentistId: string | null;
  /** Clinic-local "YYYY-MM-DD". */
  today: string;
  timeZone: string;
  selected: FreeSlotDto | null;
  onSelect: (slot: FreeSlotDto) => void;
}) {
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i));
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState<FreeSlotDto[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    publicFreeSlotsAction(slug, { serviceId, dentistId: dentistId ?? undefined, date }).then((list) => {
      if (cancelled) return;
      const byTime = new Map<string, FreeSlotDto>();
      for (const slot of list) if (!byTime.has(slot.startsAt)) byTime.set(slot.startsAt, slot);
      setSlots([...byTime.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt)));
    });
    return () => {
      cancelled = true;
      setSlots(null);
    };
  }, [slug, serviceId, dentistId, date]);

  const hourOf = (iso: string) => zonedParts(new Date(iso), timeZone).hour;
  const groups = [
    { label: t.booking.morning, items: slots?.filter((s) => hourOf(s.startsAt) < 12) ?? [] },
    { label: t.booking.afternoon, items: slots?.filter((s) => hourOf(s.startsAt) >= 12) ?? [] },
  ];

  return (
    <div className="grid gap-5">
      <div
        className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pt-1 pb-3"
        role="listbox"
        aria-label={t.booking.when}
      >
        {days.map((day) => {
          const noon = new Date(`${day}T12:00:00Z`);
          const weekday = noon.toLocaleDateString("fr-DZ", { timeZone: "UTC", weekday: "short" });
          const month = noon.toLocaleDateString("fr-DZ", { timeZone: "UTC", month: "short" });
          const active = day === date;
          return (
            <button
              key={day}
              type="button"
              role="option"
              aria-selected={active}
              aria-label={noon.toLocaleDateString("fr-DZ", {
                timeZone: "UTC",
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
              data-date={day}
              onClick={() => setDate(day)}
              className={cn(
                "bg-card shadow-surface focus-visible:ring-ring/50 flex w-15 shrink-0 snap-start flex-col items-center rounded-2xl py-2.5 text-sm transition-colors outline-none focus-visible:ring-[3px]",
                active ? "bg-primary text-primary-foreground" : "hover:bg-accent",
                isoWeekday(day) === 5 && !active && "text-muted-foreground",
              )}
            >
              <span className="text-xs capitalize">{weekday.replace(".", "")}</span>
              <span className="font-display text-lg font-bold tabular-nums">{Number(day.slice(8))}</span>
              <span className="text-xs">{month.replace(".", "")}</span>
            </button>
          );
        })}
      </div>

      {slots === null ? (
        <p className="text-muted-foreground py-6 text-center text-sm">{t.booking.loadingSlots}</p>
      ) : slots.length === 0 ? (
        <p className="text-muted-foreground py-6 text-center text-sm">{t.booking.noSlots}</p>
      ) : (
        <div className="grid gap-4" data-testid="public-slots">
          {groups
            .filter((g) => g.items.length > 0)
            .map((group) => (
              <div key={group.label} className="grid gap-2">
                <p className="text-sm font-semibold">{group.label}</p>
                <div className="grid grid-cols-3 gap-2 min-[360px]:grid-cols-4">
                  {group.items.map((slot) => (
                    <button
                      key={slot.startsAt}
                      type="button"
                      aria-pressed={selected?.startsAt === slot.startsAt}
                      onClick={() => onSelect(slot)}
                      className={cn(
                        "bg-card shadow-surface focus-visible:ring-ring/50 h-11 rounded-full text-sm font-semibold tabular-nums transition-colors outline-none focus-visible:ring-[3px]",
                        selected?.startsAt === slot.startsAt ? "bg-primary text-primary-foreground" : "hover:bg-accent",
                      )}
                    >
                      {formatTime(slot.startsAt, timeZone)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
