import { Suspense } from "react";
import type { Metadata } from "next";
import {
  addDays,
  isoWeekday,
  zonedDate,
  zonedTimeToUtc,
  type AppointmentDto,
  type AvailabilitySlot,
  type DentistDto,
  type ServiceDto,
} from "@dentalflow/validation";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";
import { CalendarShell } from "./calendar-shell";
import type { CalendarData, CalendarView } from "./calendar-types";

export const metadata: Metadata = { title: t.calendar.title };

export default function AppointmentsPage({ searchParams }: PageProps<"/appointments">) {
  return (
    <>
      <h1 className="sr-only">{t.calendar.title}</h1>
      <Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
        <Calendar searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Calendar({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { token, user } = await requireSession();
  const timeZone = user.organization.timezone;
  const today = zonedDate(new Date(), timeZone);

  const view: CalendarView = params.view === "week" ? "week" : "day";
  const date = typeof params.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : today;
  // Weeks start on Sunday in Algeria.
  const rangeStart = view === "day" ? date : addDays(date, -(isoWeekday(date) % 7));
  const rangeEnd = addDays(rangeStart, view === "day" ? 1 : 7);

  const [allDentists, services] = await Promise.all([
    apiFetch<DentistDto[]>("/dentists", { token }),
    apiFetch<ServiceDto[]>("/services", { token }),
  ]);
  const dentists = allDentists.filter((d) => d.active);
  const requested = typeof params.dentist === "string" ? params.dentist : null;
  const dentistId = dentists.some((d) => d.id === requested) ? requested : (dentists[0]?.id ?? null);

  const query = new URLSearchParams({
    from: zonedTimeToUtc(rangeStart, 0, timeZone).toISOString(),
    to: zonedTimeToUtc(rangeEnd, 0, timeZone).toISOString(),
  });
  if (view === "week" && dentistId) query.set("dentistId", dentistId);
  const [appointments, ...hourLists] = await Promise.all([
    apiFetch<AppointmentDto[]>(`/appointments?${query}`, { token }),
    ...dentists.map((d) => apiFetch<AvailabilitySlot[]>(`/dentists/${d.id}/availability`, { token })),
  ]);

  const data: CalendarData = {
    view,
    date,
    timeZone,
    dentists,
    services: services.filter((s) => s.active),
    hours: Object.fromEntries(dentists.map((d, i) => [d.id, hourLists[i]])),
    appointments,
    dentistId: view === "week" ? dentistId : null,
  };
  return <CalendarShell data={data} today={today} />;
}
