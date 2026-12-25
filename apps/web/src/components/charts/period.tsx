import { REPORT_PERIODS, type ReportPeriod } from "@dentalflow/validation";
import { SegmentedNav } from "@/components/segmented-nav";
import { formatDay } from "@/lib/dates";
import { t } from "@/i18n/fr";
import { Delta } from "./small";

export const DEFAULT_PERIOD: ReportPeriod = "30d";

export function parsePeriod(value: string | string[] | undefined, standard = DEFAULT_PERIOD): ReportPeriod {
  return REPORT_PERIODS.find((p) => p === value) ?? standard;
}

/** One choice of period for every number and chart of the page. */
export function PeriodNav({
  path,
  period,
  standard = DEFAULT_PERIOD,
}: {
  path: string;
  period: ReportPeriod;
  /** The period of the page when none is chosen. */
  standard?: ReportPeriod;
}) {
  return (
    <SegmentedNav
      label={t.stats.period}
      items={REPORT_PERIODS.map((p) => ({
        href: p === standard ? path : `${path}${path.includes("?") ? "&" : "?"}period=${p}`,
        label: t.stats.periods[p],
        active: p === period,
      }))}
    />
  );
}

/** What a bar or a point covers: a day, six days or a month. */
export function bucketLabels(period: ReportPeriod, date: string): { label: string; title: string } {
  if (period === "12m") {
    return {
      label: formatDay(date, { day: undefined, month: "short", year: undefined }),
      title: formatDay(date, { day: undefined, month: "long" }),
    };
  }
  const label =
    period === "7d"
      ? formatDay(date, { weekday: "short", month: undefined, year: undefined })
      : formatDay(date, { year: undefined });
  if (period === "90d") {
    const end = new Date(`${date}T12:00:00Z`);
    end.setUTCDate(end.getUTCDate() + 5);
    return { label, title: t.stats.range(label, formatDay(end.toISOString().slice(0, 10), { year: undefined })) };
  }
  return { label, title: formatDay(date, { weekday: "long", month: "long", year: undefined }) };
}

/** Change of an amount: in percent, or in plain numbers when it started from nothing. */
export function AmountDelta({
  value,
  previous,
  goodWhen,
}: {
  value: number;
  previous: number | null | undefined;
  goodWhen?: "up" | "down";
}) {
  if (previous === null || previous === undefined) return null;
  const change = value - previous;
  const percent = previous > 0 ? Math.round((Math.abs(change) / previous) * 100) : null;
  if (change === 0 || percent === 0) return <Delta change={0} text={t.stats.unchanged} />;
  return <Delta change={change} text={percent === null ? `+${value}` : `${percent}\u00a0%`} goodWhen={goodWhen} />;
}

/** Change of a rate, in points. */
export function RateDelta({
  value,
  previous,
  goodWhen,
}: {
  value: number | null;
  previous: number | null | undefined;
  goodWhen?: "up" | "down";
}) {
  if (value === null || previous === null || previous === undefined) return null;
  const points = Math.round(value * 100) - Math.round(previous * 100);
  return (
    <Delta
      change={points}
      text={points === 0 ? t.stats.unchanged : t.stats.points(Math.abs(points))}
      goodWhen={goodWhen}
    />
  );
}
