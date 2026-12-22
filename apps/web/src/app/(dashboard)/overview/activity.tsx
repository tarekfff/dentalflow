import type { ReactNode } from "react";
import Link from "next/link";
import {
  BarChart3,
  CalendarCheck2,
  Clock3,
  Globe,
  MoreHorizontal,
  QrCode,
  UserRoundPlus,
  UserRoundX,
  type LucideIcon,
} from "lucide-react";
import type { OverviewReportDto, ReportPeriod } from "@dentalflow/validation";
import { ColumnChart } from "@/components/charts/column-chart";
import { AmountDelta, PeriodNav, RateDelta, bucketLabels } from "@/components/charts/period";
import { Gauge, PillBar, Sparkline } from "@/components/charts/small";
import { EmptyState } from "@/components/empty-state";
import { serviceLook } from "@/components/services/service-look";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDay } from "@/lib/dates";
import { formatNumber, formatPercent } from "@/lib/numbers";
import { t } from "@/i18n/fr";
import { BusyHours, busiestHour } from "./busy-hours";

const TOP_SERVICES = 5;

const CHART_TITLE: Record<ReportPeriod, string> = {
  "7d": t.overview.perDay,
  "30d": t.overview.perDay,
  "90d": t.overview.perSixDays,
  "12m": t.overview.perMonth,
};

/** The clinic over a period, compared with the one before. No money here: that is the finance page. */
export function Activity({ report: r }: { report: OverviewReportDto }) {
  const { current, previous, period } = r;
  const seen = current.visits + current.cancelled > 0;
  const top = r.services.slice(0, TOP_SERVICES);
  const rest = r.services.slice(TOP_SERVICES);
  const most = top[0]?.visits ?? 1;

  return (
    <section aria-labelledby="activity" className="grid gap-4 md:gap-5" data-testid="activity">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="grid gap-1">
          <h2 id="activity" className="text-xl font-bold tracking-tight">
            {t.overview.activity}
          </h2>
          <p className="text-muted-foreground text-sm">
            {t.stats.range(formatDay(r.from, { year: undefined }), formatDay(r.to))}.{" "}
            {previous ? t.stats.compared[period] : t.stats.noComparison}.
          </p>
        </div>
        <PeriodNav path="/overview" period={period} />
      </div>

      {/* A new period draws its charts again. */}
      <div key={period} className="grid gap-4 md:gap-5">
        <dl className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <Tile
            icon={CalendarCheck2}
            label={t.overview.completed}
            value={formatNumber(current.completed)}
            hint={t.overview.completedHint(formatNumber(current.visits))}
            delta={<AmountDelta value={current.completed} previous={previous?.completed} />}
            chart={<Sparkline values={r.series.map((p) => p.completed)} />}
          />
          <Tile
            icon={UserRoundPlus}
            label={t.overview.newPatients}
            value={formatNumber(current.newPatients)}
            hint={t.overview.totalPatients(formatNumber(r.totalPatients))}
            delta={<AmountDelta value={current.newPatients} previous={previous?.newPatients} />}
            chart={<Sparkline values={r.series.map((p) => p.newPatients)} color="var(--highlight)" />}
          />
          <Tile
            icon={Clock3}
            label={t.overview.fillRate}
            value={current.fillRate === null ? t.stats.none : formatPercent(current.fillRate)}
            hint={t.overview.fillHint}
            delta={<RateDelta value={current.fillRate} previous={previous?.fillRate} />}
            chart={<Gauge share={current.fillRate ?? 0} />}
          />
          <Tile
            icon={UserRoundX}
            label={t.overview.noShowRate}
            value={current.noShowRate === null ? t.stats.none : formatPercent(current.noShowRate)}
            hint={t.overview.noShowHint(formatNumber(current.noShows))}
            delta={<RateDelta value={current.noShowRate} previous={previous?.noShowRate} goodWhen="down" />}
            chart={<Gauge share={current.noShowRate ?? 0} color="var(--highlight)" />}
          />
        </dl>

        {seen ? (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-5 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
              <Card>
                <CardHeader>
                  <CardTitle>{CHART_TITLE[period]}</CardTitle>
                  <CardDescription>
                    {t.overview.chartHint(formatNumber(current.visits), formatNumber(current.cancelled))}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ColumnChart
                    label={CHART_TITLE[period]}
                    columns={r.series.map((p) => ({
                      key: p.date,
                      ...bucketLabels(period, p.date),
                      value: p.visits,
                      display: formatNumber(p.visits),
                      rows: [
                        { value: formatNumber(p.visits), label: t.overview.tooltip.visits },
                        { value: formatNumber(p.completed), label: t.overview.tooltip.completed },
                        { value: formatNumber(p.noShows), label: t.overview.tooltip.noShows },
                        { value: formatNumber(p.cancelled), label: t.overview.tooltip.cancelled },
                      ],
                    }))}
                  />
                </CardContent>
              </Card>

              {current.visits > 0 ? <Sources {...r.sources} /> : null}
            </div>
            {current.visits > 0 ? (
              <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-5 lg:grid-cols-2 xl:grid-cols-3">
                <Card>
                  <CardHeader>
                    <CardTitle>{t.overview.services}</CardTitle>
                    <CardDescription>{t.overview.servicesHint}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="grid gap-2" data-testid="top-services">
                      {top.map((s) => {
                        const { Icon, ground } = serviceLook(s);
                        return (
                          <PillBar
                            key={s.id}
                            share={s.visits / most}
                            ground={ground}
                            icon={
                              <PillIcon>
                                <Icon className="size-7" />
                              </PillIcon>
                            }
                            label={s.name}
                            value={formatNumber(s.visits)}
                          />
                        );
                      })}
                      {rest.length > 0 ? (
                        <PillBar
                          share={Math.min(1, rest.reduce((n, s) => n + s.visits, 0) / most)}
                          ground="var(--secondary)"
                          icon={
                            <PillIcon>
                              <MoreHorizontal className="text-muted-foreground size-4.5" />
                            </PillIcon>
                          }
                          label={t.overview.otherServices(rest.length)}
                          value={formatNumber(rest.reduce((n, s) => n + s.visits, 0))}
                        />
                      ) : null}
                    </ul>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>{t.overview.hours}</CardTitle>
                    <CardDescription>{busiestHour(r.hours)}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <BusyHours hours={r.hours} />
                  </CardContent>
                </Card>

                <Dentists dentists={r.dentists} />
              </div>
            ) : null}
          </>
        ) : (
          <Card>
            <EmptyState icon={BarChart3}>{t.overview.noActivity}</EmptyState>
          </Card>
        )}
      </div>
    </section>
  );
}

function PillIcon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="bg-card flex size-9 shrink-0 items-center justify-center rounded-full">
      {children}
    </span>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  hint,
  delta,
  chart,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  delta: ReactNode;
  chart: ReactNode;
}) {
  return (
    <div className="bg-card shadow-surface flex min-w-0 flex-col gap-3 rounded-2xl border p-4 max-sm:px-3.5">
      <dt className="flex items-center gap-2 text-sm font-medium max-sm:gap-1.5 max-sm:text-[0.8125rem]">
        <Icon aria-hidden className="text-primary size-4 shrink-0" />
        <span className="truncate">{label}</span>
      </dt>
      <dd className="grid gap-3">
        <span className="flex flex-wrap items-end justify-between gap-2">
          <span className="font-display text-3xl leading-none font-bold tracking-tight tabular-nums">{value}</span>
          <span className="max-sm:hidden lg:max-xl:hidden">{chart}</span>
        </span>
        <span className="text-muted-foreground flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
          {delta}
          {hint ? <span>{hint}</span> : null}
        </span>
      </dd>
    </div>
  );
}

function Dentists({ dentists }: { dentists: OverviewReportDto["dentists"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.overview.dentists}</CardTitle>
        <CardDescription>{t.overview.dentistsHint}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-4 text-sm">
          {dentists.map((d) => (
            <li key={d.id} className="grid gap-2">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-medium">{d.displayName}</span>
                <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
                  <span className="text-muted-foreground text-xs">
                    {t.overview.dentistVisits(formatNumber(d.visits))}
                  </span>
                  <span className="font-semibold">
                    {d.fillRate === null ? t.overview.noHours : formatPercent(d.fillRate)}
                  </span>
                </span>
              </span>
              <span aria-hidden className="bg-secondary h-2 overflow-hidden rounded-full">
                <span
                  className="grow-along block h-full rounded-full"
                  style={{ width: `${(d.fillRate ?? 0) * 100}%`, backgroundColor: d.color }}
                />
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function Sources({ online, staff }: OverviewReportDto["sources"]) {
  const total = online + staff;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.overview.sources}</CardTitle>
      </CardHeader>
      <CardContent className="grid flex-1 content-start gap-5">
        <dl className="grid grid-cols-2 gap-4">
          {(
            [
              [t.overview.online, online, "bg-highlight"],
              [t.overview.staff, staff, "bg-primary"],
            ] as const
          ).map(([label, n, color]) => (
            <div key={label} className="flex flex-col-reverse gap-1.5">
              <dt className="flex items-center gap-2 text-sm">
                <span aria-hidden className={`size-2.5 shrink-0 rounded-[3px] ${color}`} />
                {label}
              </dt>
              <dd className="font-display text-2xl leading-none font-bold tabular-nums">
                {formatPercent(n / total)}
                <span className="text-muted-foreground font-sans text-sm font-normal"> {formatNumber(n)}</span>
              </dd>
            </div>
          ))}
        </dl>
        <div aria-hidden className="grow-along flex h-5 w-full gap-0.5 overflow-hidden rounded-md">
          {online > 0 ? <span className="bg-highlight" style={{ flexGrow: online }} /> : null}
          {staff > 0 ? <span className="bg-primary" style={{ flexGrow: staff }} /> : null}
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-muted-foreground flex flex-1 basis-52 gap-2 text-sm">
            <Globe aria-hidden className="mt-0.5 size-4 shrink-0" />
            {t.overview.onlineHint}
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href="/settings#partager">
              <QrCode />
              {t.overview.share}
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
