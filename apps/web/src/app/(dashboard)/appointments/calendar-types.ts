import type { AppointmentDto, AvailabilitySlot, DentistDto, ServiceDto } from "@dentalflow/validation";

export type CalendarView = "day" | "week";

export interface CalendarData {
  view: CalendarView;
  /** Clinic-local date "YYYY-MM-DD" the view is centred on. */
  date: string;
  timeZone: string;
  dentists: DentistDto[];
  services: ServiceDto[];
  hours: Record<string, AvailabilitySlot[]>;
  appointments: AppointmentDto[];
  /** Week view shows one dentist at a time. */
  dentistId: string | null;
}

/** What the booking dialog starts with when a slot is clicked. */
export interface BookingDraft {
  dentistId?: string;
  date: string;
  /** UTC ISO instant. */
  startsAt?: string;
  patientId?: string;
}
