import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ClipboardList, Clock, UserX } from "lucide-react";
import { addDays, zonedDate, zonedTimeToUtc, type AppointmentDto, type FollowUpDto } from "@dentalflow/validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { formatTime } from "@/lib/dates";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { STATUS_BADGE } from "../appointments/status-style";

export const metadata: Metadata = { title: t.nav.overview };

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

  const stats = [
    { label: t.overview.todayAppointments, icon: CalendarDays, value: active.length },
    { label: t.overview.waiting, icon: Clock, value: active.filter((a) => a.status === "ARRIVED").length },
    { label: t.overview.followUpsDue, icon: ClipboardList, value: followUpsDue.length },
    { label: t.overview.noShows, icon: UserX, value: active.filter((a) => a.status === "NO_SHOW").length },
  ];

  return (
    <>
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t.overview.greeting(user.name)}</h1>
        <p className="text-muted-foreground">{t.overview.subtitle}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="gap-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardDescription>{stat.label}</CardDescription>
              <stat.icon className="text-muted-foreground size-4" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tabular-nums">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="grid gap-1.5">
            <CardTitle>{t.overview.upcoming}</CardTitle>
            {upcoming.length === 0 ? (
              <CardDescription>{active.length === 0 ? t.overview.nothingYet : t.overview.nothingLeft}</CardDescription>
            ) : null}
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/appointments">{t.overview.seeCalendar}</Link>
          </Button>
        </CardHeader>
        {upcoming.length > 0 ? (
          <CardContent>
            <ul className="divide-y text-sm" data-testid="today-appointments">
              {upcoming.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                  <span className="w-12 font-medium tabular-nums">{formatTime(a.startsAt, tz)}</span>
                  <span className="font-medium">
                    {a.patient.firstName} {a.patient.lastName}
                  </span>
                  <span className="text-muted-foreground">
                    {a.service.name} · {a.dentist.displayName}
                  </span>
                  <span className={cn("ml-auto rounded-full px-2 py-0.5 text-xs font-medium", STATUS_BADGE[a.status])}>
                    {t.calendar.statuses[a.status]}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        ) : null}
      </Card>
    </>
  );
}
