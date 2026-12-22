import { computeFreeSlots, withinWorkingHours } from './slots';

const TZ = 'Africa/Algiers'; // UTC+1, no DST
const date = '2026-12-22'; // a Tuesday
const hours = [
  { weekday: 2, startMinute: 9 * 60, endMinute: 12 * 60 },
  { weekday: 2, startMinute: 14 * 60, endMinute: 15 * 60 },
  { weekday: 3, startMinute: 8 * 60, endMinute: 18 * 60 },
];
const utc = (hhmm: string) => new Date(`${date}T${hhmm}:00.000Z`);
const times = (slots: { start: Date }[]) =>
  slots.map((s) => s.start.toISOString().slice(11, 16));

describe('computeFreeSlots', () => {
  const base = {
    date,
    timeZone: TZ,
    hours,
    busy: [],
    notBefore: new Date('2000-01-01'),
  };

  it('lists slots every 15 minutes in the working ranges, in UTC', () => {
    const slots = computeFreeSlots({
      ...base,
      durationMinutes: 60,
      bufferMinutes: 0,
    });
    // 09:00-12:00 local = 08:00-11:00 UTC; 14:00-15:00 local = 13:00-14:00 UTC
    expect(times(slots)).toEqual([
      '08:00',
      '08:15',
      '08:30',
      '08:45',
      '09:00',
      '09:15',
      '09:30',
      '09:45',
      '10:00',
      '13:00',
    ]);
    expect(slots[0].end.toISOString()).toBe('2026-12-22T09:00:00.000Z');
  });

  it('keeps the buffer clear of the next appointment', () => {
    const slots = computeFreeSlots({
      ...base,
      hours: [{ weekday: 2, startMinute: 9 * 60, endMinute: 12 * 60 }],
      durationMinutes: 30,
      bufferMinutes: 15,
      // Busy 10:00-10:30 local (09:00-09:30 UTC), with its own 15 min buffer.
      busy: [{ start: utc('09:00'), end: utc('09:45') }],
    });
    // 09:15 local ends 09:45 + 15 min buffer = 10:00 local: just fits.
    expect(times(slots)).toEqual([
      '08:00',
      '08:15',
      '09:45',
      '10:00',
      '10:15',
      '10:30',
    ]);
  });

  it('skips slots in the past and days without hours', () => {
    const later = computeFreeSlots({
      ...base,
      durationMinutes: 60,
      bufferMinutes: 0,
      notBefore: utc('09:20'),
    });
    expect(times(later)).toEqual(['09:30', '09:45', '10:00', '13:00']);

    const friday = computeFreeSlots({
      ...base,
      date: '2026-12-25',
      durationMinutes: 30,
      bufferMinutes: 0,
    });
    expect(friday).toEqual([]);
  });
});

describe('withinWorkingHours', () => {
  it('accepts a slot inside a range and refuses one across the lunch break', () => {
    expect(
      withinWorkingHours(utc('08:00'), utc('09:00'), date, TZ, hours),
    ).toBe(true);
    expect(
      withinWorkingHours(utc('10:30'), utc('11:30'), date, TZ, hours),
    ).toBe(false);
    expect(
      withinWorkingHours(utc('07:30'), utc('08:30'), date, TZ, hours),
    ).toBe(false);
  });
});
