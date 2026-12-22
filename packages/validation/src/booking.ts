import { z } from 'zod';
import type { AppointmentStatus } from './appointments';
import { patientSchema } from './patients';

/** Online bookings can be changed until this many hours before the visit. */
export const ONLINE_CHANGE_CUTOFF_HOURS = 2;

const isoInstant = z.iso.datetime({ offset: true }).transform((v) => new Date(v));

/** What a patient sends from the public booking page. */
export const publicBookingSchema = patientSchema
  .pick({ firstName: true, lastName: true, phone: true, email: true, preferredChannel: true })
  .extend({
    serviceId: z.uuid(),
    dentistId: z.uuid(),
    startsAt: isoInstant,
  });
export type PublicBookingInput = z.input<typeof publicBookingSchema>;
export type PublicBookingValues = z.output<typeof publicBookingSchema>;

export const rescheduleBookingSchema = z.object({ startsAt: isoInstant });
export type RescheduleBookingValues = z.output<typeof rescheduleBookingSchema>;

export const publicFreeSlotsQuerySchema = z.object({
  serviceId: z.uuid(),
  dentistId: z.uuid().optional(),
  date: z.iso.date(),
});

export interface PublicClinicDto {
  name: string;
  slug: string;
  timezone: string;
  services: { id: string; name: string; durationMinutes: number }[];
  /** Only dentists with working hours. */
  dentists: { id: string; displayName: string; color: string }[];
}

export interface PublicBookingDto {
  clinic: { name: string; slug: string; timezone: string };
  service: { id: string; name: string; durationMinutes: number };
  dentist: { id: string; displayName: string };
  patientFirstName: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  /** Cancel or reschedule is still allowed. */
  canChange: boolean;
}

export interface PublicBookingCreatedDto {
  booking: PublicBookingDto;
  /** Secret for the cancel / reschedule link. Shown once. */
  manageToken: string;
}
