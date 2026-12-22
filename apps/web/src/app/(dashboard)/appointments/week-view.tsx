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
  zonedDate,
  zonedTimeToUtc,
  type AppointmentDto,
  type AvailabilitySlot,
} from "@dentalflow/validation";
import { VisitCard, visitColors } from "@/components/calendar/visit-card";
import { formatTime } from "@/lib/dates";
import { t } from "@/i18n/fr";
import { DayHeading, PX_PER_MINUTE } from "./day-view";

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
  today,
  timeZone,
  hours,
  appointments,
  onSlotClick,
  onAppointmentClick,
  onMove,
}: {
  date: string;
  today: string;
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
    <div className="bg-card shadow-surface overflow-hidden rounded-2xl border" data-testid="week-view">
      <div className="max-md:overflow-x-auto">
        <div className="max-md:min-w-[52rem]">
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
            slotMinHeight={PX_PER_MINUTE * 15}
            slotHeaderContent={(info) => minutesToTime((info.time?.milliseconds ?? 0) / 60_000)}
            slotHeaderClass={(info) => (info.isMinor ? "week-quarter" : "")}
            slotLaneClass={(info) => (info.isMinor ? "week-quarter" : "")}
            dayHeaderContent={(info) => {
              const day = zonedDate(info.date, timeZone);
              return <DayHeading day={day} current={day === today} today={day === today} />;
            }}
            dayHeaderClass={(info) => (info.isToday ? "week-today" : "")}
            nowIndicatorLineClass="week-now"
            nonBusinessHoursClass="week-closed"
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
              color: String(visitColors(a.service.name).backgroundColor),
              contrastColor: String(visitColors(a.service.name).color),
              startEditable: OPEN_STATUSES.includes(a.status),
              extendedProps: { appointment: a },
              className: a.status === "NO_SHOW" ? "opacity-70" : "",
            }))}
            eventContent={(info) => {
              const a = info.event.extendedProps.appointment as AppointmentDto | undefined;
              // While a range is being selected there is no visit yet: only its time.
              if (!a) return info.timeText;
              const minutes = (new Date(a.endsAt).getTime() - new Date(a.startsAt).getTime()) / 60_000;
              return (
                <VisitCard
                  patient={`${a.patient.firstName} ${a.patient.lastName}`}
                  service={a.service.name}
                  time={
                    info.isMirror
                      ? info.timeText
                      : `${formatTime(a.startsAt, timeZone)} - ${formatTime(a.endsAt, timeZone)}`
                  }
                  status={a.status}
                  online={a.source === "ONLINE"}
                  height={minutes * PX_PER_MINUTE - 3}
                />
              );
            }}
            eventClick={(info) => onAppointmentClick(info.event.extendedProps.appointment as AppointmentDto)}
            eventDrop={async (info) => {
              const appointment = info.event.extendedProps.appointment as AppointmentDto;
              const ok = await onMove(appointment, toInstant(info.event.startStr, timeZone));
              if (!ok) info.revert();
            }}
          />
        </div>
      </div>
      <p className="text-muted-foreground border-t px-4 py-3 text-xs">{t.calendar.dragHint}</p>
    </div>
  );
}
