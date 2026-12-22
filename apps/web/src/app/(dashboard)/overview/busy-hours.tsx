import { Fragment } from "react";
import type { OverviewReportDto } from "@dentalflow/validation";
import { formatDay } from "@/lib/dates";
import { t } from "@/i18n/fr";

/** The week starts on Sunday, like the calendar. */
const WEEK = [7, 1, 2, 3, 4, 5, 6];
const LEVELS = [16, 34, 54, 76, 100];

/** 2024-01-01 was a Monday, ISO day 1. */
const dayName = (weekday: number, length: "short" | "long") =>
  formatDay(`2024-01-0${weekday}`, { weekday: length, day: undefined, month: undefined, year: undefined });

const shade = (level: number) => `color-mix(in oklab, var(--primary) ${LEVELS[level]}%, var(--card))`;

/** When patients come: a square per hour of the week, darker when there are more. */
export function BusyHours({ hours }: { hours: OverviewReportDto["hours"] }) {
  const max = Math.max(...hours.map((h) => h.visits));
  const first = Math.min(...hours.map((h) => h.hour));
  const last = Math.max(...hours.map((h) => h.hour));
  const columns = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const days = WEEK.filter((d) => hours.some((h) => h.weekday === d));
  const visits = new Map(hours.map((h) => [`${h.weekday}-${h.hour}`, h.visits]));

  return (
    <div className="grid gap-4 text-xs">
      <div
        role="img"
        aria-label={t.overview.hours}
        dir="ltr"
        className="grid items-center gap-1"
        style={{ gridTemplateColumns: `2.25rem repeat(${columns.length}, minmax(0, 1fr))` }}
      >
        {days.map((day) => (
          <Fragment key={day}>
            <span className="text-muted-foreground first-letter:uppercase">{dayName(day, "short")}</span>
            {columns.map((hour, i) => {
              const n = visits.get(`${day}-${hour}`) ?? 0;
              return (
                <span
                  key={hour}
                  title={t.overview.hoursCell(dayName(day, "long"), hour, n)}
                  className="rise hover:ring-ring h-8 rounded-md hover:ring-2"
                  style={{
                    backgroundColor: n ? shade(Math.ceil((n / max) * LEVELS.length) - 1) : "var(--muted)",
                    animationDelay: `${i * 25}ms`,
                  }}
                />
              );
            })}
          </Fragment>
        ))}
        <span />
        {columns.map((hour, i) => (
          <span key={hour} className="text-muted-foreground text-center tabular-nums">
            {columns.length <= 8 || i % 2 === 0 ? `${hour}h` : ""}
          </span>
        ))}
      </div>
      <div className="text-muted-foreground flex items-center gap-1.5">
        <span className="me-1">{t.overview.less}</span>
        {LEVELS.map((_, i) => (
          <span key={i} aria-hidden className="size-3 rounded-[3px]" style={{ backgroundColor: shade(i) }} />
        ))}
        <span className="ms-1">{t.overview.more}</span>
      </div>
    </div>
  );
}

export function busiestHour(hours: OverviewReportDto["hours"]): string {
  const top = hours.reduce((a, b) => (b.visits > a.visits ? b : a));
  return t.overview.hoursPeak(dayName(top.weekday, "long"), top.hour);
}
