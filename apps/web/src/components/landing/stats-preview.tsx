import { Clock3, UserRoundX, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { OverviewReportDto } from "@dentalflow/validation";
import { BusyHours, busiestHour } from "@/app/(dashboard)/overview/busy-hours";
import { Gauge } from "@/components/charts/small";
import { formatMoney, formatPercent } from "@/lib/numbers";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

const l = t.landing.stats;

// Made-up visits, from 8:00 to 17:00: the page says so next to the preview.
const VISITS: [weekday: number, visits: number[]][] = [
  [7, [3, 8, 11, 9, 4, 2, 6, 8, 5]],
  [1, [2, 7, 10, 8, 3, 2, 5, 6, 4]],
  [2, [3, 9, 14, 10, 4, 3, 7, 9, 5]],
  [3, [1, 5, 8, 6, 2, 1, 4, 5, 2]],
  [4, [4, 8, 10, 7, 2, 1, 3, 3, 1]],
];
const HOURS: OverviewReportDto["hours"] = VISITS.flatMap(([weekday, visits]) =>
  visits.map((n, i) => ({ weekday, hour: 8 + i, visits: n })),
);

/** A still of the statistics and the finance page, with their own charts. Decorative. */
export function StatsPreview() {
  const best = Math.max(...l.dentists.map((d) => d.value));
  return (
    <div aria-hidden className="grid gap-4 text-start select-none md:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
      <div className="bg-ink text-ink-foreground shadow-raised flex flex-col rounded-3xl p-6 sm:p-8">
        <Label icon={UserRoundX} className="text-ink-muted">
          {t.finances.missed}
        </Label>
        <p className="font-display mt-4 text-5xl font-bold tracking-tight whitespace-nowrap tabular-nums xl:text-6xl">
          {formatMoney(l.missed.value)}
        </p>
        <p className="mt-3 text-lg">{t.finances.missedHint(l.missed.visits)}</p>
        <div className="border-ink-raised mt-8 grid gap-4 border-t pt-7 lg:mt-auto">
          <p className="font-semibold">{l.byDentist}</p>
          {l.dentists.map((d) => (
            <div key={d.name} className="grid gap-2">
              <span className="flex justify-between gap-3">
                <span>{d.name}</span>
                <span className="font-semibold tabular-nums">{formatMoney(d.value)}</span>
              </span>
              <span className="bg-ink-raised h-2 overflow-hidden rounded-full">
                <span
                  className="block h-full rounded-full bg-current"
                  style={{ width: `${(d.value / best) * 100}%` }}
                />
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-card shadow-raised grid content-between gap-7 rounded-3xl border p-6 sm:p-8">
        <div className="grid gap-1">
          <p className="font-display text-xl font-semibold">{t.overview.hours}</p>
          <p className="text-muted-foreground">{busiestHour(HOURS)}</p>
        </div>
        <BusyHours hours={HOURS} />
        <div className="flex items-center justify-between gap-4 border-t pt-6">
          <div className="grid gap-1">
            <Label icon={Clock3} className="text-muted-foreground">
              {t.overview.fillRate}
            </Label>
            <p className="font-display text-4xl font-bold tabular-nums">{formatPercent(l.fillRate)}</p>
          </div>
          <Gauge share={l.fillRate} />
        </div>
      </div>
    </div>
  );
}

function Label({ icon: Icon, className, children }: { icon: LucideIcon; className?: string; children: ReactNode }) {
  return (
    <p className={cn("flex items-center gap-2 font-medium", className)}>
      <Icon className="size-4.5" />
      {children}
    </p>
  );
}
