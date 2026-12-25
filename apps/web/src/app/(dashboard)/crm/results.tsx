import { HeartHandshake, UserRoundPlus, Wallet } from "lucide-react";
import type { CrmReportDto } from "@dentalflow/validation";
import { SOURCE_ICONS } from "@/components/crm/sources";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney, formatPercent } from "@/lib/numbers";
import { t } from "@/i18n/fr";

const l = t.crm;

/** What became of the requests of a period. */
export function CrmResults({ report: r }: { report: CrmReportDto }) {
  const total = Object.values(r.stages).reduce((sum, n) => sum + n, 0);
  const won = r.stages.WON;
  const steps = [
    { label: l.receivedCount, value: total },
    { label: l.answered, value: total - r.stages.NEW },
    { label: l.booked, value: r.stages.BOOKED + won },
    { label: l.came, value: won },
  ];
  const mostLost = Math.max(1, ...r.lostReasons.map((x) => x.leads));
  const mostLeads = Math.max(1, ...r.sources.map((x) => x.leads));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-5 lg:grid-cols-2" data-testid="crm-results">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>{l.journey}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_auto]">
          {total === 0 ? (
            <EmptyState icon={UserRoundPlus}>{l.resultsEmpty}</EmptyState>
          ) : (
            <dl className="grid gap-4">
              {steps.map((step) => (
                <div key={step.label} className="grid gap-1.5 text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="font-medium">{step.label}</dt>
                    <dd className="flex items-baseline gap-2 tabular-nums">
                      <span className="font-display text-lg leading-none font-bold">{step.value}</span>
                      <span className="text-muted-foreground w-11 text-end text-xs">{formatPercent(step.value / total)}</span>
                    </dd>
                  </div>
                  <Bar share={step.value / total} />
                </div>
              ))}
            </dl>
          )}
          <div className="grid content-start gap-3 sm:grid-cols-2 xl:w-72 xl:grid-cols-1">
            {r.wonValue !== null ? (
              <Fact icon={Wallet} label={l.wonValue} value={formatMoney(r.wonValue)} hint={l.wonValueHint} />
            ) : null}
            <Fact
              icon={HeartHandshake}
              label={l.back}
              value={String(r.winBack.returned)}
              hint={l.backText(r.winBack.returned, r.winBack.called)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{l.bySource}</CardTitle>
          <CardDescription>{l.bySourceHint}</CardDescription>
        </CardHeader>
        <CardContent>
          {r.sources.length === 0 ? (
            <p className="text-muted-foreground text-sm">{l.resultsEmpty}</p>
          ) : (
            <ul className="grid gap-4 text-sm">
              {r.sources.map((s) => {
                const Icon = SOURCE_ICONS[s.source];
                return (
                  <li key={s.source} className="grid gap-1.5">
                    <span className="flex items-center gap-2.5">
                      <Icon aria-hidden className="text-primary size-4 shrink-0" />
                      <span className="font-medium">{l.sources[s.source]}</span>
                      <span className="text-muted-foreground ms-auto text-xs">{l.sourceLine(s.leads, s.won)}</span>
                    </span>
                    <Bar share={s.leads / mostLeads} inner={s.won / s.leads} />
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{l.why}</CardTitle>
        </CardHeader>
        <CardContent>
          {r.lostReasons.length === 0 ? (
            <p className="text-muted-foreground text-sm">{l.noLost}</p>
          ) : (
            <ul className="grid gap-4 text-sm">
              {r.lostReasons.map((x) => (
                <li key={x.reason} className="grid gap-1.5">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{l.lostReasons[x.reason]}</span>
                    <span className="font-semibold tabular-nums">{x.leads}</span>
                  </span>
                  <Bar share={x.leads / mostLost} color="var(--muted-foreground)" />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** With `inner`, the full color is the part that came, on a lighter bar of all requests. */
function Bar({ share, inner, color = "var(--primary)" }: { share: number; inner?: number; color?: string }) {
  return (
    <span aria-hidden className="bg-secondary block h-2.5 overflow-hidden rounded-full">
      <span
        className="grow-along block h-full overflow-hidden rounded-full"
        style={{
          width: `${share * 100}%`,
          backgroundColor: inner === undefined ? color : `color-mix(in oklab, ${color} 30%, var(--secondary))`,
        }}
      >
        {inner ? (
          <span className="block h-full rounded-full" style={{ width: `${inner * 100}%`, backgroundColor: color }} />
        ) : null}
      </span>
    </span>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="bg-accent/60 grid content-start gap-2 rounded-xl p-4">
      <span className="flex items-center gap-2 text-sm font-medium">
        <Icon aria-hidden className="text-primary size-4" />
        {label}
      </span>
      <span className="font-display text-2xl leading-none font-bold tracking-tight tabular-nums">{value}</span>
      <span className="text-muted-foreground text-xs">{hint}</span>
    </div>
  );
}
