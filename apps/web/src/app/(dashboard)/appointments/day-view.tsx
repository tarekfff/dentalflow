"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  isoWeekday,
  minutesToTime,
  OPEN_STATUSES,
  zonedParts,
  zonedTimeToUtc,
  type AppointmentDto,
  type AvailabilitySlot,
  type DentistDto,
} from "@dentalflow/validation";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { formatTime } from "@/lib/dates";
import { STATUS_BADGE } from "./status-style";

const PX_PER_MINUTE = 1.6; // 15 minutes = 24 px
const SNAP = 15;

interface Drag {
  appointment: AppointmentDto;
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
  dentistId: string;
  minute: number;
}

/**
 * One column per dentist for one day. Click an empty working slot to book;
 * drag an open appointment to another time or dentist to move it.
 */
export function DayView({
  date,
  timeZone,
  dentists,
  hours,
  appointments,
  onSlotClick,
  onAppointmentClick,
  onMove,
}: {
  date: string;
  timeZone: string;
  dentists: DentistDto[];
  hours: Record<string, AvailabilitySlot[]>;
  appointments: AppointmentDto[];
  onSlotClick: (dentistId: string, startsAt: string) => void;
  onAppointmentClick: (appointment: AppointmentDto) => void;
  onMove: (appointment: AppointmentDto, dentistId: string, startsAt: string) => void;
}) {
  const weekday = isoWeekday(date);
  const columnsRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  const todays = dentists.flatMap((d) => (hours[d.id] ?? []).filter((h) => h.weekday === weekday));
  const localMinute = (iso: string) => {
    const p = zonedParts(new Date(iso), timeZone);
    return p.hour * 60 + p.minute;
  };
  const apptMinutes = appointments.flatMap((a) => [localMinute(a.startsAt), localMinute(a.endsAt)]);
  const dayStart = Math.floor(Math.min(480, ...todays.map((h) => h.startMinute), ...apptMinutes) / 60) * 60;
  const dayEnd = Math.ceil(Math.max(1080, ...todays.map((h) => h.endMinute), ...apptMinutes) / 60) * 60;
  const height = (dayEnd - dayStart) * PX_PER_MINUTE;
  const hourMarks = Array.from({ length: (dayEnd - dayStart) / 60 + 1 }, (_, i) => dayStart + i * 60);

  const minuteAt = (clientY: number, column: HTMLElement) => {
    const y = clientY - column.getBoundingClientRect().top;
    const minute = dayStart + Math.floor(y / PX_PER_MINUTE / SNAP) * SNAP;
    return Math.min(Math.max(minute, dayStart), dayEnd - SNAP);
  };
  const columnAt = (clientX: number): HTMLElement | null => {
    const columns = columnsRef.current?.querySelectorAll<HTMLElement>("[data-dentist-column]") ?? [];
    return Array.from(columns).find((c) => {
      const r = c.getBoundingClientRect();
      return clientX >= r.left && clientX <= r.right;
    }) ?? null;
  };

  const onPointerDown = (e: ReactPointerEvent, appointment: AppointmentDto) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({
      appointment,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      dentistId: appointment.dentist.id,
      minute: localMinute(appointment.startsAt),
    });
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    if (!OPEN_STATUSES.includes(drag.appointment.status)) return;
    const column = columnAt(e.clientX);
    const startMinute = localMinute(drag.appointment.startsAt);
    const minute = Math.round((startMinute + dy / PX_PER_MINUTE) / SNAP) * SNAP;
    setDrag({
      ...drag,
      moved: true,
      dentistId: column?.dataset.dentistColumn ?? drag.dentistId,
      minute: Math.min(Math.max(minute, dayStart), dayEnd - SNAP),
    });
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const { appointment, moved, dentistId, minute } = drag;
    setDrag(null);
    if (!moved) return onAppointmentClick(appointment);
    const changed = dentistId !== appointment.dentist.id || minute !== localMinute(appointment.startsAt);
    if (changed) onMove(appointment, dentistId, zonedTimeToUtc(date, minute, timeZone).toISOString());
  };

  if (dentists.length === 0) {
    return <p className="text-muted-foreground py-12 text-center text-sm">{t.calendar.noDentists}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border" data-testid="day-view">
      <div className="flex min-w-fit">
        {/* Time axis */}
        <div className="bg-background sticky left-0 z-20 w-14 shrink-0 border-r">
          <div className="h-10 border-b" />
          <div className="relative" style={{ height }}>
            {hourMarks.slice(0, -1).map((m) => (
              <span
                key={m}
                className="text-muted-foreground absolute right-2 -translate-y-1/2 text-xs tabular-nums"
                style={{ top: (m - dayStart) * PX_PER_MINUTE }}
              >
                {m === dayStart ? "" : minutesToTime(m)}
              </span>
            ))}
          </div>
        </div>

        <div ref={columnsRef} className="flex flex-1">
          {dentists.map((dentist) => {
            const working = (hours[dentist.id] ?? []).filter((h) => h.weekday === weekday);
            const mine = appointments.filter((a) => a.dentist.id === dentist.id);
            return (
              <div key={dentist.id} className="min-w-44 flex-1 border-r last:border-r-0">
                <div className="bg-background sticky top-0 z-10 flex h-10 items-center gap-2 border-b px-3 text-sm font-medium">
                  <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: dentist.color }} />
                  <span className="truncate">{dentist.displayName}</span>
                </div>
                <div
                  data-dentist-column={dentist.id}
                  data-testid={`column-${dentist.displayName}`}
                  className="bg-muted/60 relative cursor-pointer"
                  style={{ height }}
                  onClick={(e) => {
                    const minute = minuteAt(e.clientY, e.currentTarget);
                    const inHours = working.some((h) => minute >= h.startMinute && minute < h.endMinute);
                    if (inHours) onSlotClick(dentist.id, zonedTimeToUtc(date, minute, timeZone).toISOString());
                  }}
                >
                  {working.map((h) => (
                    <div
                      key={h.startMinute}
                      className="bg-background absolute inset-x-0"
                      style={{ top: (h.startMinute - dayStart) * PX_PER_MINUTE, height: (h.endMinute - h.startMinute) * PX_PER_MINUTE }}
                    />
                  ))}
                  {working.length === 0 ? (
                    <span className="text-muted-foreground absolute inset-x-0 top-4 text-center text-xs">{t.calendar.closed}</span>
                  ) : null}
                  {hourMarks.map((m) => (
                    <div key={m} className="border-border/70 pointer-events-none absolute inset-x-0 border-t" style={{ top: (m - dayStart) * PX_PER_MINUTE }} />
                  ))}

                  {mine.map((a) => {
                    const isDragged = drag?.moved && drag.appointment.id === a.id;
                    const start = localMinute(a.startsAt);
                    const duration = (new Date(a.endsAt).getTime() - new Date(a.startsAt).getTime()) / 60_000;
                    return (
                      <AppointmentBlock
                        key={a.id}
                        appointment={a}
                        timeZone={timeZone}
                        top={(start - dayStart) * PX_PER_MINUTE}
                        height={duration * PX_PER_MINUTE}
                        bufferHeight={a.bufferMinutes * PX_PER_MINUTE}
                        faded={isDragged}
                        onPointerDown={(e) => onPointerDown(e, a)}
                        onPointerMove={onPointerMove}
                        onPointerUp={onPointerUp}
                      />
                    );
                  })}

                  {drag?.moved && drag.dentistId === dentist.id ? (
                    <div
                      className="border-primary bg-primary/15 pointer-events-none absolute inset-x-1 z-20 rounded-md border-2 border-dashed px-2 py-1 text-xs font-medium"
                      style={{
                        top: (drag.minute - dayStart) * PX_PER_MINUTE,
                        height:
                          ((new Date(drag.appointment.endsAt).getTime() - new Date(drag.appointment.startsAt).getTime()) / 60_000) *
                          PX_PER_MINUTE,
                      }}
                    >
                      {minutesToTime(drag.minute)}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function AppointmentBlock({
  appointment: a,
  timeZone,
  top,
  height,
  bufferHeight,
  faded,
  ...handlers
}: {
  appointment: AppointmentDto;
  timeZone: string;
  top: number;
  height: number;
  bufferHeight: number;
  faded?: boolean;
  onPointerDown: (e: ReactPointerEvent) => void;
  onPointerMove: (e: ReactPointerEvent) => void;
  onPointerUp: (e: ReactPointerEvent) => void;
}) {
  const open = OPEN_STATUSES.includes(a.status);
  return (
    <>
      <button
        type="button"
        data-testid="appointment"
        data-appointment-id={a.id}
        aria-label={`${a.patient.firstName} ${a.patient.lastName}, ${formatTime(a.startsAt, timeZone)}, ${t.calendar.statuses[a.status]}`}
        className={cn(
          "absolute inset-x-1 z-10 flex touch-none flex-col overflow-hidden rounded-md border-l-4 px-2 text-left text-xs shadow-sm select-none",
          height < 40 ? "justify-center" : "py-1",
          open ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
          faded && "opacity-40",
          a.status === "NO_SHOW" && "opacity-60",
        )}
        style={{
          top,
          height: Math.max(height, 22),
          borderLeftColor: a.dentist.color,
          backgroundColor: `color-mix(in oklab, ${a.dentist.color} 14%, var(--background))`,
        }}
        onClick={(e) => e.stopPropagation()}
        {...handlers}
      >
        {height < 40 ? (
          <span className="truncate">
            <span className="font-medium">
              {a.patient.firstName} {a.patient.lastName}
            </span>{" "}
            <span className="text-muted-foreground tabular-nums">
              · {formatTime(a.startsAt, timeZone)} · {a.service.name}
            </span>
          </span>
        ) : (
          <>
            <span className="truncate font-medium">
              {a.patient.firstName} {a.patient.lastName}
            </span>
            <span className="text-muted-foreground truncate tabular-nums">
              {formatTime(a.startsAt, timeZone)} · {a.service.name}
              {a.source === "ONLINE" ? ` · ${t.calendar.online}` : ""}
            </span>
          </>
        )}
        {height > 50 ? (
          <span className={cn("mt-auto w-fit rounded-full px-1.5 py-0.5 text-[10px] font-medium", STATUS_BADGE[a.status])}>
            {t.calendar.statuses[a.status]}
          </span>
        ) : null}
      </button>
      {bufferHeight > 0 ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-1 rounded-b-md"
          style={{
            top: top + height,
            height: bufferHeight,
            backgroundImage: `repeating-linear-gradient(45deg, transparent 0 4px, color-mix(in oklab, ${a.dentist.color} 18%, transparent) 4px 8px)`,
          }}
        />
      ) : null}
    </>
  );
}
