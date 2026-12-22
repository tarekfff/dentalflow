"use client";

import FullCalendar from "@fullcalendar/react";
import interactionPlugin from "@fullcalendar/react/interaction";
import frLocale from "@fullcalendar/react/locales/fr";
import classicThemePlugin from "@fullcalendar/react/themes/classic";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";
import {
  minutesToTime,
  OPEN_STATUSES,
  zonedTimeToUtc,
  type AppointmentDto,
  type AvailabilitySlot,
} from "@dentalflow/validation";
import { t } from "@/i18n/fr";

/** FullCalendar's ISO strings: with an offset they're instants, without they're clinic wall time. */
function toInstant(value: string, timeZone: string): string {
  if (/[zZ]|[+-]\d\d:\d\d$/.test(value)) return new Date(value).toISOString();
  const [date, time = "00:00"] = value.split("T");
  const [h, m] = time.split(":").map(Number);
  return zonedTimeToUtc(date, h * 60 + m, timeZone).toISOString();
}

const plugins = [timeGridPlugin, interactionPlugin, classicThemePlugin];

/** One dentist's week (free FullCalendar time grid). */
export function WeekView({
  date,
  timeZone,
  hours,
  appointments,
  onSlotClick,
  onAppointmentClick,
  onMove,
}: {
  date: string;
  timeZone: string;
  hours: AvailabilitySlot[];
  appointments: AppointmentDto[];
  onSlotClick: (startsAt: string) => void;
  onAppointmentClick: (appointment: AppointmentDto) => void;
  onMove: (appointment: AppointmentDto, startsAt: string) => Promise<boolean>;
}) {
  const minStart = Math.min(480, ...hours.map((h) => h.startMinute));
  const maxEnd = Math.max(1080, ...hours.map((h) => h.endMinute));

  return (
    <div className="bg-card shadow-surface rounded-2xl border p-3 max-md:overflow-x-auto" data-testid="week-view">
      <div className="max-md:min-w-[44rem]">
        <FullCalendar
          plugins={plugins}
          initialView="timeGridWeek"
          initialDate={date}
          key={date}
          timeZone={timeZone}
          locale={frLocale}
          firstDay={0}
          headerToolbar={false}
          allDaySlot={false}
          height="auto"
          nowIndicator
          slotDuration="00:15:00"
          slotHeaderInterval="01:00"
          slotMinTime={minutesToTime(Math.floor(minStart / 60) * 60)}
          slotMaxTime={minutesToTime(Math.min(1440, Math.ceil(maxEnd / 60) * 60))}
          businessHours={hours.map((h) => ({
            daysOfWeek: [h.weekday % 7],
            startTime: minutesToTime(h.startMinute),
            endTime: minutesToTime(h.endMinute),
          }))}
          selectable
          selectConstraint="businessHours"
          select={(info) => onSlotClick(toInstant(info.startStr, timeZone))}
          eventDurationEditable={false}
          events={appointments.map((a) => ({
            id: a.id,
            title: `${a.patient.firstName} ${a.patient.lastName} · ${a.service.name}`,
            start: a.startsAt,
            end: a.endsAt,
            color: `color-mix(in oklab, ${a.dentist.color} 16%, var(--card))`,
            contrastColor: "var(--foreground)",
            startEditable: OPEN_STATUSES.includes(a.status),
            extendedProps: { appointment: a },
            className: a.status === "NO_SHOW" ? "opacity-60" : "",
          }))}
          eventClick={(info) => onAppointmentClick(info.event.extendedProps.appointment as AppointmentDto)}
          eventDrop={async (info) => {
            const appointment = info.event.extendedProps.appointment as AppointmentDto;
            const ok = await onMove(appointment, toInstant(info.event.startStr, timeZone));
            if (!ok) info.revert();
          }}
        />
      </div>
      <p className="text-muted-foreground mt-2 px-1 text-xs">{t.calendar.dragHint}</p>
    </div>
  );
}
