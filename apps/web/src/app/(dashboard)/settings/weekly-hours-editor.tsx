"use client";

import { useState, useTransition } from "react";
import { Copy, Plus, Trash2 } from "lucide-react";
import { minutesToTime, timeToMinutes, weeklyAvailabilitySchema, type AvailabilitySlot } from "@dentalflow/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError } from "@/components/form-field";
import { t } from "@/i18n/fr";
import type { ActionResult } from "./dentists/actions";

/** Algeria's week starts on Sunday; Friday and Saturday are the weekend. */
export const WEEK_ORDER = [7, 1, 2, 3, 4, 5, 6];
const WORKDAYS = [7, 1, 2, 3, 4];

type Range = { start: string; end: string };
type Week = Record<number, Range[]>;

function toWeek(slots: AvailabilitySlot[]): Week {
  const week: Week = Object.fromEntries(WEEK_ORDER.map((d) => [d, []]));
  for (const s of slots) {
    week[s.weekday].push({ start: minutesToTime(s.startMinute), end: minutesToTime(s.endMinute) });
  }
  return week;
}

function toSlots(week: Week): AvailabilitySlot[] {
  return WEEK_ORDER.flatMap((weekday) =>
    week[weekday].map((r) => ({
      weekday,
      startMinute: timeToMinutes(r.start),
      endMinute: r.end === "00:00" ? 1440 : timeToMinutes(r.end),
    })),
  );
}

function translate(message: string): string {
  if (message === "Time ranges overlap") return t.setup.hours.overlap;
  if (message === "End must be after start") return t.setup.hours.endAfterStart;
  return t.errors.invalid;
}

export function WeeklyHoursEditor({
  save: saveSlots,
  initial,
  readOnly,
}: {
  save: (input: { slots: AvailabilitySlot[] }) => Promise<ActionResult>;
  initial: AvailabilitySlot[];
  readOnly: boolean;
}) {
  const [week, setWeek] = useState<Week>(() => toWeek(initial));
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const update = (fn: (draft: Week) => void) => {
    setWeek((prev) => {
      const draft: Week = Object.fromEntries(
        Object.entries(prev).map(([d, ranges]) => [d, ranges.map((r) => ({ ...r }))]),
      );
      fn(draft);
      return draft;
    });
    setSaved(false);
  };

  const save = () => {
    const slots = toSlots(week);
    const parsed = weeklyAvailabilitySchema.safeParse({ slots });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const index = issue.path[1];
      const day = typeof index === "number" ? t.weekdays[slots[index]?.weekday] : undefined;
      setError(day ? `${day} : ${translate(issue.message)}` : translate(issue.message));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await saveSlots(parsed.data);
      if (result.ok) setSaved(true);
      else setError(result.error);
    });
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      <FormError message={error} />
      <ul className="divide-y rounded-xl border" data-testid="weekly-hours">
        {WEEK_ORDER.map((weekday) => {
          const ranges = week[weekday];
          return (
            <li
              key={weekday}
              className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[6rem_1fr_auto] sm:items-start"
              data-weekday={weekday}
            >
              <span className="pt-2 text-sm font-medium">{t.weekdays[weekday]}</span>
              <div className="grid grid-cols-1 gap-2">
                {ranges.length === 0 ? (
                  <span className="text-muted-foreground pt-2 text-sm">{t.setup.hours.closed}</span>
                ) : (
                  ranges.map((range, i) =>
                    readOnly ? (
                      <span key={i} className="text-sm leading-6 tabular-nums">
                        {range.start} – {range.end}
                      </span>
                    ) : (
                      <div key={i} className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground sr-only">{t.setup.hours.from}</span>
                        <Input
                          type="time"
                          step={300}
                          value={range.start}
                          aria-label={`${t.weekdays[weekday]} ${t.setup.hours.from}`}
                          className="w-full min-w-0 max-sm:px-2 sm:w-28 sm:shrink-0 [&::-webkit-calendar-picker-indicator]:hidden"
                          onChange={(e) => update((d) => void (d[weekday][i].start = e.target.value))}
                        />
                        <span className="text-muted-foreground">{t.setup.hours.to}</span>
                        <Input
                          type="time"
                          step={300}
                          value={range.end}
                          aria-label={`${t.weekdays[weekday]} ${t.setup.hours.to}`}
                          className="w-full min-w-0 max-sm:px-2 sm:w-28 sm:shrink-0 [&::-webkit-calendar-picker-indicator]:hidden"
                          onChange={(e) => update((d) => void (d[weekday][i].end = e.target.value))}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`${t.setup.hours.removeRange} (${t.weekdays[weekday]})`}
                          onClick={() => update((d) => void d[weekday].splice(i, 1))}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    ),
                  )
                )}
              </div>
              {readOnly ? null : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    update((d) => {
                      const last = d[weekday].at(-1);
                      d[weekday].push(last ? { start: "14:00", end: "18:00" } : { start: "09:00", end: "12:00" });
                    })
                  }
                >
                  <Plus />
                  {t.setup.hours.addRange}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {readOnly ? null : (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={save} disabled={pending}>
            {t.setup.save}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              update((d) => {
                const source = d[WORKDAYS[0]];
                for (const day of WORKDAYS) d[day] = source.map((r) => ({ ...r }));
              })
            }
          >
            <Copy />
            {t.setup.hours.copyToWorkdays}
          </Button>
          {saved ? (
            <span role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
              {t.setup.hours.saved}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}
