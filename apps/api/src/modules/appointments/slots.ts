import { isoWeekday, zonedTimeToUtc } from '@dentalflow/validation';

export interface WorkingRange {
  weekday: number;
  startMinute: number;
  endMinute: number;
}

export interface BusyRange {
  start: Date;
  /** Busy until: end of the appointment plus its buffer. */
  end: Date;
}

export interface SlotRequest {
  /** Clinic-local date "YYYY-MM-DD". */
  date: string;
  timeZone: string;
  durationMinutes: number;
  bufferMinutes: number;
  hours: WorkingRange[];
  busy: BusyRange[];
  /** Slots starting before this instant are left out. */
  notBefore: Date;
  stepMinutes?: number;
}

/**
 * Free start times for one dentist on one day. A slot fits when the
 * treatment ends inside a working range, and its busy range
 * [start, end + buffer) touches no other busy range: the same rule as the
 * database's exclusion constraint.
 */
export function computeFreeSlots(
  req: SlotRequest,
): { start: Date; end: Date }[] {
  const step = req.stepMinutes ?? 15;
  const weekday = isoWeekday(req.date);
  const slots: { start: Date; end: Date }[] = [];

  for (const range of req.hours.filter((h) => h.weekday === weekday)) {
    for (
      let minute = range.startMinute;
      minute + req.durationMinutes <= range.endMinute;
      minute += step
    ) {
      const start = zonedTimeToUtc(req.date, minute, req.timeZone);
      if (start < req.notBefore) continue;
      const end = new Date(start.getTime() + req.durationMinutes * 60_000);
      const busyUntil = new Date(end.getTime() + req.bufferMinutes * 60_000);
      const clash = req.busy.some((b) => start < b.end && b.start < busyUntil);
      if (!clash) slots.push({ start, end });
    }
  }
  return slots.sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** Whether [start, end) lies inside one of the dentist's working ranges that day. */
export function withinWorkingHours(
  start: Date,
  end: Date,
  date: string,
  timeZone: string,
  hours: WorkingRange[],
): boolean {
  const weekday = isoWeekday(date);
  return hours
    .filter((h) => h.weekday === weekday)
    .some(
      (h) =>
        start >= zonedTimeToUtc(date, h.startMinute, timeZone) &&
        end <= zonedTimeToUtc(date, h.endMinute, timeZone),
    );
}
