import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  Clock,
  PhoneCall,
  UserX,
  type LucideIcon,
} from "lucide-react";
import {
  addDays,
  formatPhone,
  zonedDate,
  zonedTimeToUtc,
  type AppointmentDto,
  type FollowUpDto,
} from "@dentalflow/validation";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/empty-state";
import { PersonAvatar } from "@/components/person-avatar";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { formatDay, formatTime } from "@/lib/dates";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { STATUS_BADGE } from "../appointments/status-style";

export const metadata: Metadata = { title: t.nav.overview };

const CALL_LIST_LENGTH = 5;

export default function OverviewPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Today />
    </Suspense>
  );
}

async function Today() {
  const { token, user } = await requireSession();
  const tz = user.organization.timezone;
  const today = zonedDate(new Date(), tz);
  const [appointments, followUpsDue] = await Promise.all([
    apiFetch<AppointmentDto[]>(
      `/appointments?${new URLSearchParams({
        from: zonedTimeToUtc(today, 0, tz).toISOString(),
        to: zonedTimeToUtc(addDays(today, 1), 0, tz).toISOString(),
        includeCancelled: "true",
      })}`,
      { token },
    ),
    apiFetch<FollowUpDto[]>(`/follow-ups?${new URLSearchParams({ dueBefore: today })}`, { token }),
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
            <span className="first-letter:uppercase inline-block">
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
      <dl className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <Stat label={t.overview.todayAppointments} icon={CalendarDays} value={active.length} />
        <Stat label={t.overview.waiting} icon={Clock} value={active.filter((a) => a.status === "ARRIVED").length} />
        <Stat label={t.overview.followUpsDue} icon={ClipboardList} value={followUpsDue.length} />
        <Stat label={t.overview.noShows} icon={UserX} value={active.filter((a) => a.status === "NO_SHOW").length} />
      </dl>

      <div className="grid items-start gap-4 md:gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card className="gap-3">
          <CardHeader>
            <CardTitle>{t.overview.upcoming}</CardTitle>
            {upcoming.length > 0 ? <CardDescription>{t.overview.remaining(upcoming.length)}</CardDescription> : null}
          </CardHeader>
          {upcoming.length === 0 ? (
            <EmptyState icon={CalendarCheck}>
              {active.length === 0 ? t.overview.nothingYet : t.overview.nothingLeft}
            </EmptyState>
          ) : (
            <CardContent className="px-2 sm:px-3">
              <ul className="grid gap-0.5" data-testid="today-appointments">
                {upcoming.map((a) => (
                  <UpcomingRow key={a.id} appointment={a} timeZone={tz} next={a.id === next?.id} />
                ))}
              </ul>
            </CardContent>
          )}
        </Card>

        <div className="grid gap-4 md:gap-6">
          <CallList followUps={followUpsDue} />
          {active.length > 0 ? <DentistLoad appointments={active} /> : null}
        </div>
      </div>
    </>
  );
}

function Stat({ label, icon: Icon, value }: { label: string; icon: LucideIcon; value: number }) {
  return (
    <div className="bg-card shadow-surface flex flex-col justify-between gap-4 rounded-2xl border p-4 md:p-5">
      <dt className="flex items-start justify-between gap-2 text-sm font-medium">
        <span className="text-muted-foreground">{label}</span>
        <Icon aria-hidden className="text-primary size-4.5 shrink-0" />
      </dt>
      <dd className="font-display text-3xl leading-none font-bold tabular-nums md:text-4xl">{value}</dd>
    </div>
  );
}

function UpcomingRow({
  appointment: a,
  timeZone,
  next,
}: {
  appointment: AppointmentDto;
  timeZone: string;
  next: boolean;
}) {
  return (
    <li
      className={cn(
        "grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2.5 text-sm sm:px-3",
        next && "bg-accent",
      )}
    >
      <span className="grid">
        <span className="font-semibold tabular-nums">{formatTime(a.startsAt, timeZone)}</span>
        {next ? <span className="text-primary text-xs font-medium">{t.overview.nextUp}</span> : null}
      </span>
      <span className="flex min-w-0 items-center gap-3">
        <PersonAvatar
          name={`${a.patient.firstName} ${a.patient.lastName}`}
          color={a.dentist.color}
          className="max-sm:hidden"
        />
        <span className="grid min-w-0">
          <Link href={`/patients/${a.patient.id}`} className="truncate font-medium hover:underline">
            {a.patient.firstName} {a.patient.lastName}
          </Link>
          <span className="text-muted-foreground truncate">
            {a.service.name} · {a.dentist.displayName}
          </span>
        </span>
      </span>
      <StatusPill className={STATUS_BADGE[a.status]}>{t.calendar.statuses[a.status]}</StatusPill>
    </li>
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
          <ul className="divide-y text-sm">
            {followUps.slice(0, CALL_LIST_LENGTH).map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="grid min-w-0">
                  <span className="truncate font-medium">
                    {f.patient.firstName} {f.patient.lastName}
                  </span>
                  <span className="text-muted-foreground truncate">{f.reason}</span>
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

function DentistLoad({ appointments }: { appointments: AppointmentDto[] }) {
  const byDentist = new Map<string, { name: string; color: string; total: number; done: number }>();
  for (const a of appointments) {
    const row = byDentist.get(a.dentist.id) ?? {
      name: a.dentist.displayName,
      color: a.dentist.color,
      total: 0,
      done: 0,
    };
    row.total += 1;
    if (a.status === "COMPLETED") row.done += 1;
    byDentist.set(a.dentist.id, row);
  }
  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle>{t.overview.byDentist}</CardTitle>
        <CardDescription>{t.overview.byDentistHint}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-4 text-sm">
          {[...byDentist.entries()].map(([id, d]) => (
            <li key={id} className="grid gap-1.5">
              <span className="flex justify-between gap-3">
                <span className="truncate font-medium">{d.name}</span>
                <span className="text-muted-foreground tabular-nums">
                  {d.done} / {d.total}
                </span>
              </span>
              <span aria-hidden className="bg-secondary h-2 overflow-hidden rounded-full">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${(d.done / d.total) * 100}%`, backgroundColor: d.color }}
                />
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
