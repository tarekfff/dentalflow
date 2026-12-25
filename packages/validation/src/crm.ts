import { z } from 'zod';
import { phoneSchema } from './patients';
import { REPORT_PERIODS, type ReportPeriod } from './reports';

// ---------- Requests (leads) ----------

/** Where a request comes from. */
export const LEAD_SOURCES = [
  'PHONE',
  'WHATSAPP',
  'FACEBOOK',
  'INSTAGRAM',
  'REFERRAL',
  'WALK_IN',
  'WEBSITE',
  'OTHER',
] as const;
export const leadSourceSchema = z.enum(LEAD_SOURCES);
export type LeadSource = z.infer<typeof leadSourceSchema>;

export const leadStageSchema = z.enum(['NEW', 'CONTACTED', 'BOOKED', 'WON', 'LOST']);
export type LeadStage = z.infer<typeof leadStageSchema>;

/** Requests someone still has to answer. */
export const OPEN_LEAD_STAGES: LeadStage[] = ['NEW', 'CONTACTED'];

/** The columns of the board. Lost requests have their own list. */
export const BOARD_STAGES = ['NEW', 'CONTACTED', 'BOOKED', 'WON'] as const satisfies LeadStage[];
/** How long a won request stays on the board. */
export const WON_ON_BOARD_DAYS = 30;

export const LOST_REASONS = ['PRICE', 'NO_ANSWER', 'ELSEWHERE', 'NOT_INTERESTED', 'OTHER'] as const;
export const lostReasonSchema = z.enum(LOST_REASONS);
export type LostReason = z.infer<typeof lostReasonSchema>;

const isoDate = z.iso.date();
const optionalId = z
  .union([z.uuid(), z.literal('')])
  .transform((v) => (v === '' ? null : v))
  .nullish();
const optionalDate = z
  .union([isoDate, z.literal('')])
  .transform((v) => (v === '' ? null : v))
  .nullish();
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullish();

export const createLeadSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  /** Often unknown before the person books. */
  lastName: optionalText(80),
  phone: phoneSchema,
  source: leadSourceSchema,
  serviceId: optionalId,
  note: optionalText(1000),
  /** Clinic-local "YYYY-MM-DD" of the next call. */
  nextActionOn: optionalDate,
  /** The person already has a record. */
  patientId: optionalId,
});
export type CreateLeadInput = z.input<typeof createLeadSchema>;
export type CreateLeadValues = z.output<typeof createLeadSchema>;

export const updateLeadSchema = createLeadSchema.partial();
export type UpdateLeadValues = z.output<typeof updateLeadSchema>;

/** BOOKED is only reached by booking a visit from the request. */
export const moveLeadSchema = z
  .object({
    stage: leadStageSchema.exclude(['BOOKED']),
    lostReason: lostReasonSchema.optional(),
  })
  .refine((v) => v.stage !== 'LOST' || v.lostReason !== undefined, {
    path: ['lostReason'],
    message: 'Pick a reason',
  });
export type MoveLeadInput = z.infer<typeof moveLeadSchema>;

export const interactionKindSchema = z.enum(['NOTE', 'CALL', 'NO_ANSWER', 'WHATSAPP']);
export type InteractionKind = z.infer<typeof interactionKindSchema>;

export const createInteractionSchema = z
  .object({
    kind: interactionKindSchema,
    note: optionalText(1000),
  })
  .refine((v) => v.kind !== 'NOTE' || !!v.note, { path: ['note'], message: 'Write the note' });
export type CreateInteractionValues = z.output<typeof createInteractionSchema>;

/** Books a visit from a request, and opens the patient's record if there is none. */
export const bookLeadSchema = z.object({
  dentistId: z.uuid(),
  serviceId: z.uuid(),
  startsAt: z.iso.datetime({ offset: true }).transform((v) => new Date(v)),
  notes: z.string().trim().max(1000).optional(),
  /** Needed when the request has none: a patient record has a full name. */
  lastName: optionalText(80),
});
export type BookLeadValues = z.output<typeof bookLeadSchema>;

export const leadListQuerySchema = z.object({
  /** board (default): open, booked and recently won requests; lost: the lost ones. */
  scope: z.enum(['board', 'lost']).default('board'),
  patientId: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
});
export type LeadListQuery = z.output<typeof leadListQuerySchema>;

export interface LeadDto {
  id: string;
  stage: LeadStage;
  firstName: string;
  lastName: string | null;
  phone: string;
  source: LeadSource;
  note: string | null;
  nextActionOn: string | null;
  lostReason: LostReason | null;
  contactAttempts: number;
  lastContactedAt: string | null;
  stageChangedAt: string;
  createdAt: string;
  /** Price of the treatment asked for, in whole dinars. Null when unknown, and for everyone but the owner. */
  value: number | null;
  /** The person's record, once there is one. */
  patientId: string | null;
  service: { id: string; name: string; icon: string | null } | null;
  appointment: { id: string; startsAt: string } | null;
}

export interface InteractionDto {
  id: string;
  kind: InteractionKind;
  note: string | null;
  by: string | null;
  createdAt: string;
}

export interface LeadDetailDto extends LeadDto {
  createdBy: string | null;
  /** Newest first. */
  interactions: InteractionDto[];
}

// ---------- Patients to bring back ----------

/** MISSED: did not come last time. CANCELLED: cancelled and took no other visit. INACTIVE: not seen for months. */
export const WIN_BACK_SEGMENTS = ['MISSED', 'CANCELLED', 'INACTIVE'] as const;
export const winBackSegmentSchema = z.enum(WIN_BACK_SEGMENTS);
export type WinBackSegment = z.infer<typeof winBackSegmentSchema>;

export const WIN_BACK_MONTHS = [6, 9, 12] as const;
/** Someone called or written to leaves the list for this long. */
export const WIN_BACK_PAUSE_DAYS = 14;

export const winBackQuerySchema = z.object({
  /** Missing: the first segment that has someone. */
  segment: winBackSegmentSchema.optional(),
  /** Not seen for at least this many months. */
  months: z.coerce
    .number()
    .pipe(z.union(WIN_BACK_MONTHS.map((m) => z.literal(m))))
    .default(6),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type WinBackQuery = z.output<typeof winBackQuerySchema>;

export interface WinBackPatientDto {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  /** The visit that put them here: the missed or cancelled one, or the last one done. */
  lastVisit: { startsAt: string; service: { id: string; name: string; icon: string | null } };
  /** Visits done so far. */
  visits: number;
}

export interface WinBackDto {
  segment: WinBackSegment;
  counts: Record<WinBackSegment, number>;
  items: WinBackPatientDto[];
  /** Called or written to lately, so left out for now. */
  paused: number;
  total: number;
  page: number;
  pageSize: number;
}

/** Puts patients on reception's call list (follow-ups due today). */
export const winBackFollowUpsSchema = z.object({
  patientIds: z.array(z.uuid()).min(1).max(100),
  reason: z.string().trim().min(1).max(500),
});
export type WinBackFollowUpsInput = z.infer<typeof winBackFollowUpsSchema>;

// ---------- Results ----------

export const crmReportQuerySchema = z.object({ period: z.enum(REPORT_PERIODS).default('90d') });
export type CrmReportQuery = z.output<typeof crmReportQuerySchema>;

export interface CrmReportDto {
  period: ReportPeriod;
  from: string;
  to: string;
  /** Requests received in the period, by where they are now. */
  stages: Record<LeadStage, number>;
  /** Most requests first. */
  sources: { source: LeadSource; leads: number; won: number }[];
  lostReasons: { reason: LostReason; leads: number }[];
  /** Value of the won requests, for the owner. */
  wonValue: number | null;
  /** From the list of patients to bring back: put on the call list, and booked or seen since. */
  winBack: { called: number; returned: number };
}

/** What waits in the CRM, for the overview and the tabs. */
export interface CrmSummaryDto {
  /** New requests, and those to call again today or before. */
  toAnswer: number;
  winBack: number;
}

// ---------- A patient's history ----------

/** Everything that happened with a patient, newest first. Admin data only. */
export type TimelineEntryDto = { id: string; at: string } & (
  | {
      type: 'visit';
      status: 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
      service: { name: string; icon: string | null };
      dentist: string;
      reason: string | null;
    }
  | { type: 'message'; kind: string; channel: 'EMAIL' | 'WHATSAPP' }
  | { type: 'interaction'; kind: InteractionKind; note: string | null; by: string | null }
  | { type: 'request'; source: LeadSource; service: string | null }
);
