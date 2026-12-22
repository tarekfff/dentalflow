"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { addDays, zonedDate, type AppointmentDto } from "@dentalflow/validation";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/native-select";
import { SegmentedNav } from "@/components/segmented-nav";
import { FormError } from "@/components/form-field";
import { t } from "@/i18n/fr";
import { moveAppointmentAction } from "./actions";
import { AppointmentDialog } from "./appointment-dialog";
import { BookingDialog } from "./booking-dialog";
import type { BookingDraft, CalendarData } from "./calendar-types";
import { DayView } from "./day-view";
import { WeekView } from "./week-view";

export function CalendarShell({ data, today }: { data: CalendarData; today: string }) {
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [selected, setSelected] = useState<AppointmentDto | null>(null);
  const [message, setMessage] = useState<{ error?: string; info?: string }>({});
  const [, startTransition] = useTransition();

  const move = async (appointment: AppointmentDto, startsAt: string, dentistId?: string) => {
    const result = await moveAppointmentAction(appointment.id, { startsAt, dentistId });
    setMessage(result.ok ? { info: t.calendar.moved } : { error: result.error });
    return !!result.ok;
  };

  const weekDentist = data.dentists.find((d) => d.id === data.dentistId) ?? data.dentists[0];

  return (
    <div className="grid gap-4">
      <Toolbar
        data={data}
        today={today}
        onNew={() => {
          setMessage({});
          setDraft({ date: data.date < today ? today : data.date, dentistId: data.dentistId ?? undefined });
        }}
      />
      <FormError message={message.error} />
      {message.info ? (
        <p
          role="status"
          className="w-fit rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
        >
          {message.info}
        </p>
      ) : null}

      {data.view === "day" ? (
        <DayView
          date={data.date}
          timeZone={data.timeZone}
          dentists={data.dentists}
          hours={data.hours}
          appointments={data.appointments}
          onSlotClick={(dentistId, startsAt) => {
            setMessage({});
            setDraft({ date: data.date, dentistId, startsAt });
          }}
          onAppointmentClick={setSelected}
          onMove={(appointment, dentistId, startsAt) =>
            startTransition(async () => {
              await move(appointment, startsAt, dentistId === appointment.dentist.id ? undefined : dentistId);
            })
          }
        />
      ) : weekDentist ? (
        <WeekView
          date={data.date}
          timeZone={data.timeZone}
          hours={data.hours[weekDentist.id] ?? []}
          appointments={data.appointments.filter((a) => a.dentist.id === weekDentist.id)}
          onSlotClick={(startsAt) => {
            setMessage({});
            setDraft({ date: zonedDate(new Date(startsAt), data.timeZone), dentistId: weekDentist.id, startsAt });
          }}
          onAppointmentClick={setSelected}
          onMove={(appointment, startsAt) => move(appointment, startsAt)}
        />
      ) : (
        <div className="bg-card shadow-surface rounded-2xl border">
          <EmptyState icon={CalendarDays}>{t.calendar.noDentists}</EmptyState>
        </div>
      )}

      {draft ? (
        <BookingDialog
          key={`${draft.dentistId}-${draft.startsAt}-${draft.date}`}
          draft={draft}
          onClose={() => setDraft(null)}
          dentists={data.dentists}
          services={data.services}
          timeZone={data.timeZone}
        />
      ) : null}
      <AppointmentDialog
        key={selected?.id}
        appointment={selected}
        timeZone={data.timeZone}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

function Toolbar({ data, today, onNew }: { data: CalendarData; today: string; onNew: () => void }) {
  const router = useRouter();
  const step = data.view === "day" ? 1 : 7;
  const href = (changes: Partial<{ view: string; date: string; dentist: string | null }>) => {
    const params = new URLSearchParams({ view: data.view, date: data.date });
    if (data.dentistId) params.set("dentist", data.dentistId);
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    return `/appointments?${params}`;
  };
  const [y, m, d] = data.date.split("-").map(Number);
  const noon = new Date(Date.UTC(y, m - 1, d, 12));
  const title =
    data.view === "day"
      ? noon.toLocaleDateString("fr-DZ", {
          timeZone: "UTC",
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : `${t.calendar.week} · ${noon.toLocaleDateString("fr-DZ", { timeZone: "UTC", month: "long", year: "numeric" })}`;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline">
        <Link href={href({ date: today })}>{t.calendar.today}</Link>
      </Button>
      <div className="flex">
        <Button asChild variant="ghost" size="icon" aria-label={t.calendar.previous}>
          <Link href={href({ date: addDays(data.date, -step) })}>
            <ChevronLeft className="rtl:rotate-180" />
          </Link>
        </Button>
        <Button asChild variant="ghost" size="icon" aria-label={t.calendar.next}>
          <Link href={href({ date: addDays(data.date, step) })}>
            <ChevronRight className="rtl:rotate-180" />
          </Link>
        </Button>
      </div>
      <h2
        className="order-first w-full text-xl font-bold tracking-tight first-letter:uppercase md:order-none md:ms-1 md:w-auto"
        data-testid="calendar-title"
      >
        {title}
      </h2>
      <div className="flex md:ms-auto flex-wrap items-center gap-2">
        {data.view === "week" && data.dentists.length > 0 ? (
          <NativeSelect
            size="sm"
            className="w-44"
            aria-label={t.calendar.dentist}
            value={data.dentistId ?? data.dentists[0].id}
            onChange={(e) => router.push(href({ dentist: e.target.value }))}
          >
            {data.dentists.map((d) => (
              <option key={d.id} value={d.id}>
                {d.displayName}
              </option>
            ))}
          </NativeSelect>
        ) : null}
        <SegmentedNav
          label={t.calendar.view}
          items={(["day", "week"] as const).map((view) => ({
            href: href({ view }),
            label: view === "day" ? t.calendar.day : t.calendar.week,
            active: data.view === view,
          }))}
        />
        <Button onClick={onNew} disabled={data.dentists.length === 0 || data.services.length === 0}>
          <Plus />
          {t.calendar.book}
        </Button>
      </div>
    </div>
  );
}
