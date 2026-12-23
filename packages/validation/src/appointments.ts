import { z } from 'zod';

export const appointmentStatusSchema = z.enum([
  'PENDING',
  'CONFIRMED',
  'ARRIVED',
  'IN_TREATMENT',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
]);
export type AppointmentStatus = z.infer<typeof appointmentStatusSchema>;

/**
 * pending -> confirmed -> arrived -> in treatment -> completed,
 * plus cancelled and no-show. Final statuses have no way out.
 */
export const STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  PENDING: ['CONFIRMED', 'ARRIVED', 'CANCELLED', 'NO_SHOW'],
  CONFIRMED: ['ARRIVED', 'CANCELLED', 'NO_SHOW', 'PENDING'],
  ARRIVED: ['IN_TREATMENT', 'COMPLETED', 'CONFIRMED'],
  IN_TREATMENT: ['COMPLETED', 'ARRIVED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

/** Statuses in which an appointment can still be moved or cancelled. */
export const OPEN_STATUSES: AppointmentStatus[] = ['PENDING', 'CONFIRMED'];

const isoInstant = z.iso.datetime({ offset: true }).transform((v) => new Date(v));

export const createAppointmentSchema = z.object({
  patientId: z.uuid(),
  dentistId: z.uuid(),
  serviceId: z.uuid(),
  startsAt: isoInstant,
  notes: z.string().trim().max(1000).optional(),
  /** Book from a follow-up: the task becomes BOOKED and links this visit. */
  followUpTaskId: z.uuid().optional(),
});
export type CreateAppointmentInput = z.input<typeof createAppointmentSchema>;
export type CreateAppointmentValues = z.output<typeof createAppointmentSchema>;

export const moveAppointmentSchema = z.object({
  startsAt: isoInstant,
  /** Move to another dentist at the same time. */
  dentistId: z.uuid().optional(),
});
export type MoveAppointmentInput = z.input<typeof moveAppointmentSchema>;
export type MoveAppointmentValues = z.output<typeof moveAppointmentSchema>;

export const cancelAppointmentSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});
export type CancelAppointmentInput = z.infer<typeof cancelAppointmentSchema>;

export const updateAppointmentStatusSchema = z.object({
  status: appointmentStatusSchema.exclude(['CANCELLED']),
});
export type UpdateAppointmentStatusInput = z.infer<typeof updateAppointmentStatusSchema>;

export const appointmentListQuerySchema = z
  .object({
    from: isoInstant,
    to: isoInstant,
    dentistId: z.uuid().optional(),
    patientId: z.uuid().optional(),
    includeCancelled: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  })
  .refine((q) => q.to > q.from, { message: 'to must be after from', path: ['to'] })
  .refine((q) => q.to.getTime() - q.from.getTime() <= 92 * 86_400_000, {
    message: 'Range is limited to 92 days',
    path: ['to'],
  });
export type AppointmentListQuery = z.output<typeof appointmentListQuerySchema>;

export const freeSlotsQuerySchema = z.object({
  serviceId: z.uuid(),
  /** Leave out to get the slots of every active dentist. */
  dentistId: z.uuid().optional(),
  /** Clinic-local date, "YYYY-MM-DD". */
  date: z.iso.date(),
});
export type FreeSlotsQuery = z.infer<typeof freeSlotsQuerySchema>;

export interface FreeSlotDto {
  dentistId: string;
  /** UTC ISO instants. */
  startsAt: string;
  endsAt: string;
}

export interface AppointmentDto {
  id: string;
  status: AppointmentStatus;
  /** STAFF or ONLINE (public booking page). */
  source: 'STAFF' | 'ONLINE';
  startsAt: string;
  endsAt: string;
  bufferMinutes: number;
  notes: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  /** Where the patient asked for WhatsApp messages about this visit, if they did. */
  whatsappPhone: string | null;
  patient: { id: string; firstName: string; lastName: string; phone: string };
  dentist: { id: string; displayName: string; color: string };
  service: { id: string; name: string; durationMinutes: number; icon: string | null };
  createdAt: string;
}

export interface AppointmentHistoryDto {
  changes: {
    id: string;
    action: 'created' | 'moved' | 'cancelled' | 'status_changed';
    actorType: 'USER' | 'PATIENT' | 'SYSTEM';
    actorName: string | null;
    before: Record<string, unknown> | null;
    after: Record<string, unknown> | null;
    createdAt: string;
  }[];
  notifications: {
    id: string;
    kind: 'CONFIRMATION' | 'REMINDER_24H' | 'REMINDER_2H' | 'RESCHEDULED' | 'CANCELLATION';
    channel: 'EMAIL' | 'WHATSAPP';
    status: 'QUEUED' | 'SENT' | 'SKIPPED' | 'FAILED';
    recipient: string | null;
    detail: string | null;
    createdAt: string;
  }[];
}
