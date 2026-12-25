import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CalendarX2,
  Inbox,
  Package,
  PhoneCall,
  type LucideIcon,
} from "lucide-react";
import {
  addDays,
  formatPhone,
  zonedDate,
  zonedTimeToUtc,
  type AppointmentDto,
  type CrmSummaryDto,
  type FollowUpDto,
  type OverviewReportDto,
  type StockSummaryDto,
} from "@dentalflow/validation";
import { STATUS_DOT } from "@/components/calendar/visit-card";
import { parsePeriod } from "@/components/charts/period";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/empty-state";
import { ServiceIcon } from "@/components/booking/parts";
import { LockedFeature } from "@/components/plans/upgrade";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { formatDay, formatTime } from "@/lib/dates";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { Activity } from "./activity";
import { TodayCard } from "./today";

export const metadata: Metadata = { title: t.nav.overview };

const UPCOMING_LENGTH = 5;
const CALL_LIST_LENGTH = 4;

export default function OverviewPage({ searchParams }: PageProps<"/overview">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Overview searchParams={searchParams} />
    </Suspense>
  );
}

async function Overview({ searchParams }: Pick<PageProps<"/overview">, "searchParams">) {
  const { token, user } = await requireSession();
  const { features } = user.plan;
  const calls = features.includes("FOLLOW_UPS");
  const period = parsePeriod((await searchParams).period);
  const tz = user.organization.timezone;
  const today = zonedDate(new Date(), tz);
  const [appointments, followUpsDue, report, crm, stock] = await Promise.all([
    apiFetch<AppointmentDto[]>(
      `/appointments?${new URLSearchParams({
        from: zonedTimeToUtc(today, 0, tz).toISOString(),
        to: zonedTimeToUtc(addDays(today, 1), 0, tz).toISOString(),
        includeCancelled: "true",
      })}`,
      { token },
    ),
    calls ? apiFetch<FollowUpDto[]>(`/follow-ups?${new URLSearchParams({ dueBefore: today })}`, { token }) : [],
    features.includes("STATISTICS")
      ? apiFetch<OverviewReportDto>(`/reports/overview?period=${period}`, { token })
      : null,
    features.includes("CRM") ? apiFetch<CrmSummaryDto>("/crm/summary", { token }) : null,
    features.includes("STOCK") ? apiFetch<StockSummaryDto>("/stock/summary", { token }) : null,
  ]);
  const active = appointments.filter((a) => a.status !== "CANCELLED");
  const now = new Date().getTime();
  const upcoming = active.filter(
    (a) => new Date(a.endsAt).getTime() > now && a.status !== "COMPLETED" && a.status !== "NO_SHOW",
  );
  const next = upcoming.find((a) => new Date(a.startsAt).getTime() > now);

  return (
    <>
      <PageHeader
        title={t.overview.greeting(user.name)}
        description={
          <>
            <span className="inline-block first-letter:uppercase">
              {formatDay(today, { weekday: "long", month: "long", year: undefined })}
            </span>
            . {t.overview.subtitle}
          </>
        }
        actions={
          <Button asChild>
            <Link href="/appointments">
              <CalendarDays />
              {t.overview.seeCalendar}
            </Link>
          </Button>
        }
      />
      {/* Phones read the day first, then who comes, then who to call. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-5 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] xl:grid-rows-[auto_1fr]">
        <TodayCard visits={active} next={next} calls={calls ? followUpsDue.length : null} timeZone={tz} />
        <Upcoming visits={upcoming} total={active.length} nextId={next?.id} timeZone={tz} />
        {calls ? <CallList followUps={followUpsDue} /> : <LockedFeature feature="FOLLOW_UPS" />}
      </div>
      <ToDo crm={crm} stock={stock} />
      {report ? <Activity report={report} /> : <LockedFeature feature="STATISTICS" />}
    </>
  );
}

function Upcoming({
  visits,
  total,
  nextId,
  timeZone,
}: {
  visits: AppointmentDto[];
  total: number;
  nextId: string | undefined;
  timeZone: string;
}) {
  const hidden = visits.length - UPCOMING_LENGTH;
  return (
    <Card className="gap-3 xl:row-span-2">
      <CardHeader>
        <CardTitle>{t.overview.upcoming}</CardTitle>
        {visits.length > 0 ? <CardDescription>{t.overview.remaining(visits.length)}</CardDescription> : null}
      </CardHeader>
      {visits.length === 0 ? (
        <EmptyState icon={CalendarCheck}>{total === 0 ? t.overview.nothingYet : t.overview.nothingLeft}</EmptyState>
      ) : (
        <CardContent className="grid gap-2 px-3 sm:px-3">
          <ul className="grid gap-0.5" data-testid="today-appointments">
            {visits.slice(0, UPCOMING_LENGTH).map((a) => (
              <li
                key={a.id}
                className={cn(
                  "grid grid-cols-[2.75rem_auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2 text-sm",
                  a.id === nextId && "bg-accent",
                )}
              >
                <span className="font-semibold tabular-nums">{formatTime(a.startsAt, timeZone)}</span>
                <ServiceIcon service={a.service} />
                <span className="grid min-w-0">
                  <Link href={`/patients/${a.patient.id}`} className="truncate font-medium hover:underline">
                    {a.patient.firstName} {a.patient.lastName}
                  </Link>
                  <span className="text-muted-foreground truncate text-xs">
                    {a.id === nextId ? (
                      <span className="text-primary font-semibold">{t.overview.nextUp} · </span>
                    ) : null}
                    {a.service.name} · {a.dentist.displayName}
                  </span>
                </span>
                <span
                  title={t.calendar.statuses[a.status]}
                  className={cn("size-2.5 rounded-full", STATUS_DOT[a.status])}
                >
                  <span className="sr-only">{t.calendar.statuses[a.status]}</span>
                </span>
              </li>
            ))}
          </ul>
          {hidden > 0 ? (
            <Button asChild variant="ghost" size="sm" className="w-full">
              <Link href="/appointments">
                {t.overview.others(hidden)}
                <ArrowRight className="rtl:rotate-180" />
              </Link>
            </Button>
          ) : null}
        </CardContent>
      )}
    </Card>
  );
}

function CallList({ followUps }: { followUps: FollowUpDto[] }) {
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>{t.overview.callList}</CardTitle>
        {followUps.length > 0 ? (
          <CardAction>
            <Button asChild variant="ghost" size="sm" className="-me-2 -mt-1">
              <Link href="/follow-ups">
                {t.overview.openCallList}
                <ArrowRight className="rtl:rotate-180" />
              </Link>
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      {followUps.length === 0 ? (
        <CardContent>
          <p className="text-muted-foreground text-sm">{t.overview.callListEmpty}</p>
        </CardContent>
      ) : (
        <CardContent>
          <ul className="grid gap-x-10 text-sm lg:grid-cols-2">
            {followUps.slice(0, CALL_LIST_LENGTH).map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 border-t py-2.5">
                <span className="grid min-w-0">
                  <span className="truncate font-medium">
                    {f.patient.firstName} {f.patient.lastName}
                  </span>
                  <span className="text-muted-foreground truncate text-xs">{f.reason}</span>
                </span>
                <a
                  href={`tel:${f.patient.phone}`}
                  className="text-primary flex shrink-0 items-center gap-1.5 font-medium tabular-nums hover:underline"
                >
                  <PhoneCall aria-hidden className="size-3.5" />
                  {formatPhone(f.patient.phone)}
                </a>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
    </Card>
  );
}

/** What else waits today, one tap away. Nothing to do shows nothing. */
function ToDo({ crm, stock }: { crm: CrmSummaryDto | null; stock: StockSummaryDto | null }) {
  const items: { href: string; icon: LucideIcon; text: string; hint: string }[] = [];
  if (crm?.toAnswer) {
    items.push({ href: "/crm", icon: Inbox, text: t.crm.toAnswer(crm.toAnswer), hint: t.crm.toAnswerHint });
  }
  if (stock?.toOrder) {
    items.push({
      href: "/stock?tab=commander",
      icon: Package,
      text: t.stock.toOrder(stock.toOrder),
      hint: t.stock.toOrderHint(stock.out),
    });
  }
  if (stock?.expiring) {
    items.push({
      href: "/stock?filtre=expiry",
      icon: CalendarX2,
      text: t.stock.expiring(stock.expiring),
      hint: t.stock.expiringHint,
    });
  }
  if (items.length === 0) return null;
  return (
    <ul className="grid gap-3 md:auto-cols-fr md:grid-flow-col md:gap-5" data-testid="to-do">
      {items.map(({ href, icon: Icon, text, hint }) => (
        <li key={href}>
          <Link
            href={href}
            className="bg-card shadow-surface hover:border-input flex h-full items-center gap-3.5 rounded-2xl border p-4"
          >
            <span className="bg-highlight/10 text-highlight flex size-10 shrink-0 items-center justify-center rounded-full">
              <Icon aria-hidden className="size-5" />
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="text-sm leading-snug font-semibold">{text}</span>
              <span className="text-muted-foreground text-xs">{hint}</span>
            </span>
            <ArrowRight aria-hidden className="text-muted-foreground size-4 shrink-0 rtl:rotate-180" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
