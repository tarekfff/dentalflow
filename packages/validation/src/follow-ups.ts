import { z } from 'zod';

export const followUpStatusSchema = z.enum([
  'PENDING',
  'CONTACTED',
  'BOOKED',
  'COMPLETED',
  'UNREACHABLE',
  'POSTPONED',
  'CANCELLED',
]);
export type FollowUpStatus = z.infer<typeof followUpStatusSchema>;

export const followUpKindSchema = z.enum(['APPOINTMENT', 'REMINDER']);
export type FollowUpKind = z.infer<typeof followUpKindSchema>;

/** Statuses that still need reception's work. */
export const OPEN_FOLLOW_UP_STATUSES: FollowUpStatus[] = [
  'PENDING',
  'CONTACTED',
  'UNREACHABLE',
  'POSTPONED',
];

/**
 * pending -> contacted -> booked -> completed, plus unreachable, postponed
 * and cancelled. BOOKED is only reached by booking an appointment from the
 * task; completed and cancelled are final.
 */
export const FOLLOW_UP_TRANSITIONS: Record<FollowUpStatus, FollowUpStatus[]> = {
  PENDING: ['CONTACTED', 'UNREACHABLE', 'POSTPONED', 'COMPLETED', 'CANCELLED'],
  CONTACTED: ['CONTACTED', 'UNREACHABLE', 'POSTPONED', 'COMPLETED', 'CANCELLED'],
  UNREACHABLE: ['CONTACTED', 'UNREACHABLE', 'POSTPONED', 'COMPLETED', 'CANCELLED'],
  POSTPONED: ['CONTACTED', 'UNREACHABLE', 'POSTPONED', 'COMPLETED', 'CANCELLED'],
  BOOKED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

const isoDate = z.iso.date();
const optionalId = z
  .union([z.uuid(), z.literal('')])
  .transform((v) => (v === '' ? null : v))
  .nullish();
const optionalDate = z
  .union([isoDate, z.literal('')])
  .transform((v) => (v === '' ? null : v))
  .nullish();

const dueRangeRefinement = (
  v: { dueFrom?: string | null; dueTo?: string | null },
  ctx: z.RefinementCtx,
) => {
  if (v.dueFrom && v.dueTo && v.dueTo < v.dueFrom) {
    ctx.addIssue({
      code: 'custom',
      message: 'The range must end after it starts',
      path: ['dueTo'],
    });
  }
};

export const createFollowUpSchema = z
  .object({
    patientId: z.uuid(),
    kind: followUpKindSchema.default('APPOINTMENT'),
    reason: z.string().trim().min(1).max(500),
    /** Clinic-local "YYYY-MM-DD". */
    dueFrom: isoDate,
    /** Set it to give a range ("between the 10th and the 20th"). */
    dueTo: optionalDate,
    dentistId: optionalId,
    serviceId: optionalId,
    assignedToId: optionalId,
  })
  .superRefine(dueRangeRefinement);
export type CreateFollowUpInput = z.input<typeof createFollowUpSchema>;
export type CreateFollowUpValues = z.output<typeof createFollowUpSchema>;

export const updateFollowUpSchema = z
  .object({
    kind: followUpKindSchema.optional(),
    reason: z.string().trim().min(1).max(500).optional(),
    dueFrom: isoDate.optional(),
    dueTo: optionalDate,
    dentistId: optionalId,
    serviceId: optionalId,
    assignedToId: optionalId,
  })
  .superRefine(dueRangeRefinement);
export type UpdateFollowUpInput = z.input<typeof updateFollowUpSchema>;
export type UpdateFollowUpValues = z.output<typeof updateFollowUpSchema>;

/** Reception logs a call, postpones, completes or cancels a task. */
export const followUpActionSchema = z
  .object({
    status: followUpStatusSchema.exclude(['BOOKED']),
    note: z.string().trim().max(500).optional(),
    /** Required with POSTPONED: the new due date. */
    postponeTo: isoDate.optional(),
  })
  .superRefine((v, ctx) => {
    if (v.status === 'POSTPONED' && !v.postponeTo) {
      ctx.addIssue({
        code: 'custom',
        message: 'Pick the new date',
        path: ['postponeTo'],
      });
    }
  });
export type FollowUpActionInput = z.infer<typeof followUpActionSchema>;

export const followUpListQuerySchema = z.object({
  /** open (default): still to do; done: booked, completed or cancelled; all. */
  scope: z.enum(['open', 'done', 'all']).default('open'),
  /** Only tasks due on or before this clinic-local date (e.g. today). */
  dueBefore: isoDate.optional(),
  patientId: z.uuid().optional(),
  assignedToId: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
});
export type FollowUpListQuery = z.output<typeof followUpListQuerySchema>;

export interface FollowUpDto {
  id: string;
  kind: FollowUpKind;
  status: FollowUpStatus;
  reason: string;
  dueFrom: string;
  dueTo: string | null;
  contactAttempts: number;
  lastContactedAt: string | null;
  lastNote: string | null;
  patient: { id: string; firstName: string; lastName: string; phone: string };
  dentist: { id: string; displayName: string; color: string } | null;
  service: { id: string; name: string; durationMinutes: number; icon: string | null } | null;
  assignedTo: { id: string; name: string } | null;
  appointment: { id: string; startsAt: string; status: string } | null;
  createdBy: { id: string; name: string } | null;
  createdAt: string;
}
