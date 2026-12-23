import { z } from 'zod';
import type { AppointmentStatus } from './appointments';
import { patientSchema, phoneSchema } from './patients';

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
    /** Number for WhatsApp messages about this visit. Null: the patient does not want them. */
    whatsappPhone: phoneSchema.nullish(),
  });
export type PublicBookingInput = z.input<typeof publicBookingSchema>;
export type PublicBookingValues = z.output<typeof publicBookingSchema>;

export const rescheduleBookingSchema = z.object({ startsAt: isoInstant });
export type RescheduleBookingValues = z.output<typeof rescheduleBookingSchema>;

/** Turns WhatsApp messages for a booking on (a number) or off (null). */
export const bookingWhatsappSchema = z.object({ whatsappPhone: phoneSchema.nullable() });
export type BookingWhatsappInput = z.input<typeof bookingWhatsappSchema>;
export type BookingWhatsappValues = z.output<typeof bookingWhatsappSchema>;

export const publicFreeSlotsQuerySchema = z.object({
  serviceId: z.uuid(),
  dentistId: z.uuid().optional(),
  date: z.iso.date(),
});

export interface PublicClinicDto {
  /** False: the clinic's plan has no online booking, or it ended. */
  bookingOpen: boolean;
  name: string;
  slug: string;
  timezone: string;
  /** The clinic sends WhatsApp messages, so patients can ask for them. */
  whatsapp: boolean;
  services: { id: string; name: string; durationMinutes: number; icon: string | null }[];
  /** Only dentists with working hours. */
  dentists: { id: string; displayName: string; color: string }[];
}

export interface PublicBookingDto {
  clinic: { name: string; slug: string; timezone: string; whatsapp: boolean };
  service: { id: string; name: string; durationMinutes: number; icon: string | null };
  dentist: { id: string; displayName: string };
  patientFirstName: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  /** Where the patient asked for WhatsApp messages, if they did. */
  whatsappPhone: string | null;
  /** Cancel or reschedule is still allowed. */
  canChange: boolean;
}

export interface PublicBookingCreatedDto {
  booking: PublicBookingDto;
  /** Secret for the cancel / reschedule link. Shown once. */
  manageToken: string;
}
