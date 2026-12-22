import { addDays, type ReportPeriod } from '@dentalflow/validation';

/** Local dates "YYYY-MM-DD"; `to` is not included. */
export interface DateRange {
  from: string;
  to: string;
}

export interface ReportRange {
  current: DateRange;
  previous: DateRange;
  /** First day of each bar of the chart. */
  buckets: string[];
  previousBuckets: string[];
}

const DAYS = { '7d': 7, '30d': 30, '90d': 90 } as const;

/** "2026-12-22" and -11 give "2026-01-01": the first day of a month near `date`. */
function monthStart(date: string, months: number): string {
  const [y, m] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + months, 1)).toISOString().slice(0, 10);
}

function every(range: DateRange, step: number): string[] {
  const starts: string[] = [];
  for (let d = range.from; d < range.to; d = addDays(d, step)) starts.push(d);
  return starts;
}

/** The period that ends today, the one before it, and how the chart cuts them. */
export function reportRange(period: ReportPeriod, today: string): ReportRange {
  const to = addDays(today, 1);
  if (period === '12m') {
    const months = (first: number) =>
      Array.from({ length: 12 }, (_, i) => monthStart(today, first + i));
    const [y, m, d] = to.split('-').map(Number);
    const buckets = months(-11);
    const previousBuckets = months(-23);
    return {
      current: { from: buckets[0], to },
      previous: {
        from: previousBuckets[0],
        // The same day a year ago, so both years are equally long.
        to: new Date(Date.UTC(y - 1, m - 1, d)).toISOString().slice(0, 10),
      },
      buckets,
      previousBuckets,
    };
  }
  const days = DAYS[period];
  const current = { from: addDays(to, -days), to };
  const previous = { from: addDays(to, -2 * days), to: current.from };
  const step = period === '90d' ? 6 : 1;
  return {
    current,
    previous,
    buckets: every(current, step),
    previousBuckets: every(previous, step),
  };
}

/** Which bar a local date falls in, or -1 when it is before the first one. */
export function bucketIndex(buckets: string[], date: string): number {
  for (let i = buckets.length - 1; i >= 0; i--)
    if (buckets[i] <= date) return i;
  return -1;
}
