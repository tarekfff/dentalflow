import type { OverviewReportDto } from "@dentalflow/validation";
import { BusyHours, busiestHour } from "@/app/(dashboard)/overview/busy-hours";
import { Mouth, Socket, ToothMark } from "@/components/brand/mouth";
import { mouthShape } from "@/components/brand/teeth";
import { Gauge } from "@/components/charts/small";
import { formatMoney, formatPercent } from "@/lib/numbers";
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

const SHAPE = mouthShape(560, 560, { square: 2.3, depth: 0.95 });
/** One missing tooth for each missed appointment. */
const MISSED = [2, 5, 6, 9, 13, 14, 16, 18, 21, 22, 24, 27, 28, 31];

/** What absences cost, as the teeth they knock out, next to the app's own charts. Decorative. */
export function StatsPreview() {
  return (
    <div aria-hidden className="grid items-center gap-12 text-start select-none lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-20">
      <div className="relative mx-auto w-full max-w-lg">
        <Mouth
          shape={SHAPE}
          className="w-full"
          draw={(tooth, i) => {
            const order = MISSED.indexOf(i);
            if (order < 0) return <ToothMark key={i} tooth={tooth} />;
            return (
              <g key={i}>
                <Socket tooth={tooth} />
                <ToothMark tooth={tooth} order={order} className="tooth-falls" />
              </g>
            );
          }}
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="text-lg sm:text-xl">{t.finances.missed}</p>
          <p className="font-display text-[2.6rem] leading-tight font-bold whitespace-nowrap tabular-nums sm:text-6xl">
            {formatMoney(l.missed.value)}
          </p>
          <p className="text-lg sm:text-xl">{t.finances.missedHint(l.missed.visits)}</p>
        </div>
      </div>

      <div className="product-ui bg-card text-foreground shadow-raised grid gap-7 rounded-3xl p-6 [--muted-foreground:oklch(0.5_0.022_215)] sm:p-8">
        <div className="grid gap-1">
          <p className="font-display text-xl font-semibold">{t.overview.hours}</p>
          <p className="text-muted-foreground">{busiestHour(HOURS)}</p>
        </div>
        <BusyHours hours={HOURS} />
        <div className="flex items-center justify-between gap-4 border-t pt-6">
          <div className="grid gap-1">
            <p className="text-muted-foreground font-medium">{t.overview.fillRate}</p>
            <p className="font-display text-4xl font-bold tabular-nums">{formatPercent(l.fillRate)}</p>
          </div>
          <Gauge share={l.fillRate} />
        </div>
      </div>
    </div>
  );
}
