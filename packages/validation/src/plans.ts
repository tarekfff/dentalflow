import { z } from 'zod';
import { signUpSchema } from './auth';

/** What a plan can include. The calendar and the patients come with every plan. */
export const PLAN_FEATURES = [
  'ONLINE_BOOKING',
  'FOLLOW_UPS',
  'EMAIL_REMINDERS',
  'WHATSAPP',
  'DENTIST_ACCOUNTS',
  'STATISTICS',
  'FINANCE',
  'CRM',
  'STOCK',
] as const;
export const planFeatureSchema = z.enum(PLAN_FEATURES);
export type PlanFeature = z.infer<typeof planFeatureSchema>;

/** The plan of a clinic that signs up without choosing one. */
export const DEFAULT_PLAN_ID = 'cabinet';

export type PlanLimit = 'dentists' | 'receptionists';

export interface PlanDto {
  id: string;
  name: string;
  /** Whole dinars per month. */
  monthlyPrice: number;
  /** Null: no limit. */
  maxDentists: number | null;
  maxReceptionists: number | null;
  features: PlanFeature[];
}

/** The offer as everyone sees it, cheapest plan first. */
export interface PlanOfferDto {
  plans: PlanDto[];
  /** 0: there is no free trial. */
  trialDays: number;
  /** Months not charged when a clinic pays for a year. */
  yearlyFreeMonths: number;
  /** Shown as "soon" on the home page. Clinics whose plan has them can use them all the same. */
  comingSoon: PlanFeature[];
}

export function yearlyPrice(plan: Pick<PlanDto, 'monthlyPrice'>, freeMonths: number): number {
  return plan.monthlyPrice * (12 - freeMonths);
}

export const planStatusSchema = z.enum(['TRIAL', 'ACTIVE']);
export type PlanStatus = z.infer<typeof planStatusSchema>;
/** EXPIRED: the trial or the paid time is over. The clinic can look, but not change anything. */
export type PlanState = PlanStatus | 'EXPIRED';

/** What the current clinic may use. */
export interface ClinicPlanDto {
  id: string;
  name: string;
  state: PlanState;
  /** End of the trial or of the paid time. Null: no end. */
  endsAt: string | null;
  features: PlanFeature[];
  maxDentists: number | null;
  maxReceptionists: number | null;
}

export interface SubscriptionDto {
  plan: ClinicPlanDto;
  /** The last thing it was, also once expired. */
  status: PlanStatus;
  used: Record<PlanLimit, number>;
  /** The plan the clinic asked for and still waits for. */
  requestedPlanId: string | null;
  offer: PlanOfferDto;
}

export const choosePlanSchema = z.object({ planId: z.string().min(1).max(40) });
export type ChoosePlanInput = z.infer<typeof choosePlanSchema>;

/** Body of a 402 answer: what the clinic's plan does not allow. */
export const planErrorSchema = z.discriminatedUnion('code', [
  z.object({ code: z.literal('PLAN_EXPIRED') }),
  z.object({ code: z.literal('PLAN_FEATURE'), feature: planFeatureSchema }),
  z.object({
    code: z.literal('PLAN_LIMIT'),
    limit: z.enum(['dentists', 'receptionists']),
    max: z.number(),
  }),
]);
export type PlanErrorBody = z.infer<typeof planErrorSchema>;

export const signUpWithPlanSchema = signUpSchema.extend({
  /** The plan to try. Unknown or missing: DEFAULT_PLAN_ID. */
  plan: z.string().max(40).optional(),
});
export type SignUpWithPlanInput = z.infer<typeof signUpWithPlanSchema>;

// ---------- administration of DentalFlow itself ----------

const limitSchema = z.number().int().min(1).max(1000).nullable();

export const updatePlanSchema = z.object({
  name: z.string().trim().min(1).max(40),
  monthlyPrice: z.number().int().min(0).max(10_000_000),
  maxDentists: limitSchema,
  maxReceptionists: limitSchema,
  features: z.array(planFeatureSchema).transform((list) => PLAN_FEATURES.filter((f) => list.includes(f))),
});
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;

export const updateOfferSchema = z.object({
  trialEnabled: z.boolean(),
  trialDays: z.number().int().min(1).max(365),
  yearlyFreeMonths: z.number().int().min(0).max(11),
  comingSoon: z.array(planFeatureSchema).transform((list) => PLAN_FEATURES.filter((f) => list.includes(f))),
});
export type UpdateOfferInput = z.infer<typeof updateOfferSchema>;

export interface AdminOfferDto {
  plans: (PlanDto & { clinics: number })[];
  settings: UpdateOfferInput;
}

export const adminClinicsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  filter: z.enum(['all', 'requests', 'trial', 'active', 'expired']).default('all'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type AdminClinicsQuery = z.infer<typeof adminClinicsQuerySchema>;
export type AdminClinicsFilter = AdminClinicsQuery['filter'];

export const updateSubscriptionSchema = z
  .object({
    planId: z.string().min(1).max(40),
    status: planStatusSchema,
    /** Null: no end. */
    endsAt: z.coerce.date().nullable(),
  })
  .refine((s) => s.status === 'ACTIVE' || s.endsAt !== null, {
    path: ['endsAt'],
    message: 'A trial needs an end',
  });
export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;

export interface AdminClinicDto {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  createdAt: string;
  owner: { name: string; email: string } | null;
  planId: string;
  status: PlanStatus;
  state: PlanState;
  endsAt: string | null;
  requestedPlanId: string | null;
  requestedAt: string | null;
  dentists: number;
  receptionists: number;
  patients: number;
}

export interface AdminClinicsDto {
  items: AdminClinicDto[];
  total: number;
  pageSize: number;
  counts: Record<AdminClinicsFilter, number>;
}
