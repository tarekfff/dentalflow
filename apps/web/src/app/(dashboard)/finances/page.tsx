import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, Info, Package, PackagePlus, ReceiptText, Tags, UserRoundX, Wallet, type LucideIcon } from "lucide-react";
import type { FinanceReportDto, ReportPeriod } from "@dentalflow/validation";
import { ServiceIcon } from "@/components/booking/parts";
import { ColumnChart } from "@/components/charts/column-chart";
import { LineChart } from "@/components/charts/line-chart";
import { LINE_COLORS } from "@/components/charts/line-colors";
import { AmountDelta, PeriodNav, bucketLabels, parsePeriod } from "@/components/charts/period";
import { PageHeader } from "@/components/dashboard/page-header";
import { LockedFeature } from "@/components/plans/upgrade";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch } from "@/lib/api";
import { formatDay } from "@/lib/dates";
import { formatMoney, formatNumber, formatPercent } from "@/lib/numbers";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export const metadata: Metadata = { title: t.finances.title };

const CHART_TITLE: Record<ReportPeriod, string> = {
  "7d": t.finances.perDay,
  "30d": t.finances.perDay,
  "90d": t.finances.perSixDays,
  "12m": t.finances.perMonth,
};

export default function FinancesPage({ searchParams }: PageProps<"/finances">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Finances searchParams={searchParams} />
    </Suspense>
  );
}

async function Finances({ searchParams }: Pick<PageProps<"/finances">, "searchParams">) {
  const { token, user } = await requireSession(["OWNER"]);
  if (!user.plan.features.includes("FINANCE")) {
    return (
      <>
        <PageHeader title={t.finances.title} description={t.finances.subtitle} />
        <LockedFeature feature="FINANCE" open />
      </>
    );
  }
  const period = parsePeriod((await searchParams).period);
  const r = await apiFetch<FinanceReportDto>(`/reports/finance?period=${period}`, { token });

  return (
    <>
      <PageHeader
        title={t.finances.title}
        description={t.finances.subtitle}
        actions={r.hasPrices ? <PeriodNav path="/finances" period={period} /> : null}
      />
      {r.hasPrices ? <Report key={period} report={r} /> : <NoPrices />}
    </>
  );
}

function NoPrices() {
  return (
    <Card className="items-center gap-4 px-6 py-14 text-center">
      <span className="bg-accent text-primary flex size-14 items-center justify-center rounded-full">
        <Tags aria-hidden className="size-6" />
      </span>
      <h2 className="text-lg font-bold">{t.finances.noPricesTitle}</h2>
      <p className="text-muted-foreground max-w-md text-sm">{t.finances.noPrices}</p>
      <Button asChild>
        <Link href="/settings/services">{t.finances.addPrices}</Link>
      </Button>
    </Card>
  );
}

function Report({ report: r }: { report: FinanceReportDto }) {
  const { period } = r;
  const points = r.series.map((p, i) => {
    const before = r.series.slice(0, i + 1);
    const value = before.reduce((sum, x) => sum + x.value, 0);
    const previous = r.previous ? before.reduce((sum, x) => sum + x.previous, 0) : null;
    return {
      key: p.date,
      ...bucketLabels(period, p.date),
      value,
      previous,
      rows: [
        { value: formatMoney(value), label: t.finances.thisPeriod, color: LINE_COLORS.current },
        ...(previous === null
          ? []
          : [
              {
                value: formatMoney(previous),
                label: t.finances.before,
                color: LINE_COLORS.previous,
                dashed: true,
              },
            ]),
      ],
    };
  });
  const share = (value: number) => (r.value > 0 ? value / r.value : 0);
  const best = Math.max(1, ...r.dentists.map((d) => d.value));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Card data-testid="finance-value">
          <CardContent>
            <div className="grid gap-2">
              <h2 className="text-muted-foreground flex items-center gap-2 font-sans text-sm font-medium">
                <Wallet aria-hidden className="text-primary size-4" />
                {t.finances.value}
              </h2>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="font-display text-4xl leading-none font-bold tracking-tight tabular-nums md:text-5xl">
                  {formatMoney(r.value)}
                </span>
                <AmountDelta value={r.value} previous={r.previous?.value} />
              </p>
              <p className="text-muted-foreground text-sm">
                {t.stats.range(formatDay(r.from, { year: undefined }), formatDay(r.to))}.{" "}
                {r.previous ? t.stats.compared[period] : t.stats.noComparison}.
              </p>
            </div>
          </CardContent>
          <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t pt-4 text-sm">
              <h3 className="font-semibold">{t.finances.chart}</h3>
              {r.previous ? (
                <ul className="text-muted-foreground flex gap-4 text-xs">
                  <li className="flex items-center gap-2">
                    <span aria-hidden className="w-4 border-t-2" style={{ borderColor: LINE_COLORS.current }} />
                    {t.finances.thisPeriod}
                  </li>
                  <li className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="w-4 border-t-2 border-dashed"
                      style={{ borderColor: LINE_COLORS.previous }}
                    />
                    {t.finances.before}
                  </li>
                </ul>
              ) : null}
            </div>
            <LineChart label={t.finances.chart} points={points} className="h-64" />
          </CardContent>
        </Card>

        <dl className="grid gap-4 md:gap-6 lg:grid-cols-3 xl:grid-cols-1">
          <Tile
            icon={ReceiptText}
            label={t.finances.average}
            value={r.averagePerVisit === null ? t.stats.none : formatMoney(r.averagePerVisit)}
            hint={t.finances.averageHint(formatNumber(r.pricedVisits))}
            delta={
              r.averagePerVisit === null ? null : (
                <AmountDelta value={r.averagePerVisit} previous={r.previous?.averagePerVisit} />
              )
            }
          />
          <Tile
            icon={CalendarClock}
            label={t.finances.upcoming}
            value={formatMoney(r.upcoming.value)}
            hint={t.finances.upcomingHint(formatNumber(r.upcoming.visits))}
          />
          <Tile
            icon={UserRoundX}
            label={t.finances.missed}
            value={formatMoney(r.missed.value)}
            hint={t.finances.missedHint(formatNumber(r.missed.visits))}
          />
        </dl>
      </div>

      <div className="bg-accent text-accent-foreground flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl px-5 py-3.5 text-sm">
        <Info aria-hidden className="text-primary size-4.5 shrink-0" />
        <p className="min-w-0 flex-1 basis-60">
          {t.finances.notCash}{" "}
          {r.unpricedVisits > 0
            ? r.unpricedVisits === 1
              ? t.finances.unpricedOne
              : t.finances.unpriced(formatNumber(r.unpricedVisits))
            : null}
        </p>
        <Button asChild variant="outline" size="sm">
          <Link href="/settings/services">{t.finances.editPrices}</Link>
        </Button>
      </div>

      {r.stock ? (
        <section aria-label={t.stock.material} data-testid="finance-stock">
          <dl className="grid gap-4 sm:grid-cols-2 md:gap-6">
            <Tile
              icon={Package}
              label={t.finances.stockUsed}
              value={formatMoney(r.stock.used)}
              hint={r.value > 0 ? t.stock.usedShare(formatPercent(r.stock.used / r.value)) : t.stock.materialHint}
            />
            <Tile
              icon={PackagePlus}
              label={t.finances.stockBought}
              value={formatMoney(r.stock.bought)}
              hint={t.stock.materialHint}
            />
          </dl>
        </section>
      ) : null}

      {r.services.length === 0 ? (
        <Card className="text-muted-foreground px-6 py-10 text-center text-sm">{t.finances.nothingDone}</Card>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader>
                <CardTitle>{CHART_TITLE[period]}</CardTitle>
              </CardHeader>
              <CardContent>
                <ColumnChart
                  label={CHART_TITLE[period]}
                  columns={r.series.map((p) => ({
                    key: p.date,
                    ...bucketLabels(period, p.date),
                    value: p.value,
                    display: formatMoney(p.value),
                    rows: [{ value: formatMoney(p.value), label: "" }],
                  }))}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t.finances.dentists}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="grid gap-5 text-sm">
                  {r.dentists.map((d) => (
                    <li key={d.id} className="grid gap-2">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate font-medium">{d.displayName}</span>
                        <span className="shrink-0 font-semibold tabular-nums">{formatMoney(d.value)}</span>
                      </span>
                      <span aria-hidden className="bg-secondary h-2 overflow-hidden rounded-full">
                        <span
                          className="grow-along block h-full rounded-full"
                          style={{ width: `${(d.value / best) * 100}%`, backgroundColor: d.color }}
                        />
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {t.finances.dentistVisits(formatNumber(d.visits))},{" "}
                        {t.finances.share(formatPercent(share(d.value)))}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t.finances.details}</CardTitle>
              <CardDescription>{t.finances.servicesHint}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="@container overflow-hidden rounded-xl border">
                <Table className="table-stack" data-testid="finance-services">
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t.finances.columns.service}</TableHead>
                      <TableHead className="text-end">{t.finances.columns.price}</TableHead>
                      <TableHead className="text-end">{t.finances.columns.visits}</TableHead>
                      <TableHead className="text-end">{t.finances.columns.value}</TableHead>
                      <TableHead className="w-2/5 ps-8">{t.finances.columns.share}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {r.services.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">
                          <span className="flex items-center gap-3">
                            <ServiceIcon service={s} />
                            {s.name}
                          </span>
                        </TableCell>
                        <Amount label={t.finances.columns.price}>
                          {s.price === null ? t.finances.noPrice : formatMoney(s.price)}
                        </Amount>
                        <Amount label={t.finances.columns.visits}>{formatNumber(s.visits)}</Amount>
                        <Amount label={t.finances.columns.value}>
                          <span className="font-semibold">{formatMoney(s.value)}</span>
                        </Amount>
                        <TableCell className="@[52rem]:ps-8">
                          <span className="flex items-center gap-3">
                            <span aria-hidden className="bg-secondary h-2 flex-1 overflow-hidden rounded-full">
                              <span
                                className="grow-along bg-primary block h-full rounded-full"
                                style={{ width: `${share(s.value) * 100}%` }}
                              />
                            </span>
                            <span className="w-10 text-end tabular-nums">{formatPercent(share(s.value))}</span>
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

/** A number of the table; phones see its column's name beside it. */
function Amount({ label, children }: { label: string; children: ReactNode }) {
  return (
    <TableCell className="tabular-nums @[52rem]:text-end">
      <span className="flex justify-between gap-3 @[52rem]:justify-end">
        <span className="text-muted-foreground @[52rem]:hidden">{label}</span>
        <span>{children}</span>
      </span>
    </TableCell>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  hint,
  delta,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
  delta?: ReactNode;
}) {
  return (
    <div className="bg-card shadow-surface flex min-w-0 flex-col justify-center gap-3 rounded-2xl border p-5">
      <dt className="flex items-center gap-2.5 text-sm font-medium">
        <span className="bg-accent text-primary flex size-9 shrink-0 items-center justify-center rounded-full">
          <Icon aria-hidden className="size-4.5" />
        </span>
        {label}
      </dt>
      <dd className="grid gap-2">
        <span className="font-display text-2xl leading-none font-bold tracking-tight tabular-nums">{value}</span>
        <span className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
          {delta}
          {hint}
        </span>
      </dd>
    </div>
  );
}
