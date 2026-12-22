import { z } from 'zod';
import { emailSchema, type CreatedInvitationDto } from './auth';

// ---------- Dentists ----------

export const colorSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^#[0-9a-f]{6}$/);

export const createDentistSchema = z.object({
  displayName: z.string().trim().min(1).max(120),
  color: colorSchema,
  /** Links the profile to a member of the clinic (optional). */
  userId: z.uuid().nullish(),
  /** Or invites this person to open the dentist's account. */
  inviteEmail: emailSchema.optional(),
});
export type CreateDentistInput = z.infer<typeof createDentistSchema>;

export const updateDentistSchema = createDentistSchema.partial().extend({
  active: z.boolean().optional(),
});
export type UpdateDentistInput = z.infer<typeof updateDentistSchema>;

export interface DentistDto {
  id: string;
  displayName: string;
  color: string;
  active: boolean;
  /** False when they follow the clinic's hours. */
  customHours: boolean;
  userId: string | null;
  /** Name of the linked member, if any. */
  userName: string | null;
  /** Invited, but the account is not open yet. Only the owner sees it. */
  invited: { email: string; expiresAt: string } | null;
}

/** Answer to a change; the invitation's token is returned this one time. */
export interface SavedDentistDto extends DentistDto {
  invitation: CreatedInvitationDto | null;
}

/** Calendar colors offered in the UI. */
export const DENTIST_COLORS = [
  '#0d9488',
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#ea580c',
  '#ca8a04',
  '#16a34a',
  '#475569',
] as const;

// ---------- Services ----------

/** Icons a clinic can give a treatment. The web app draws them. */
export const SERVICE_ICONS = [
  'exam',
  'control',
  'scaling',
  'cleaning',
  'whitening',
  'filling',
  'rootCanal',
  'extraction',
  'crown',
  'bridge',
  'denture',
  'implant',
  'braces',
  'gums',
  'child',
  'xray',
  'emergency',
  'tooth',
] as const;
export type ServiceIconKey = (typeof SERVICE_ICONS)[number];

export const createServiceSchema = z.object({
  name: z.string().trim().min(1).max(120),
  durationMinutes: z.coerce.number().int().min(5).max(480).multipleOf(5),
  bufferMinutes: z.coerce.number().int().min(0).max(120).multipleOf(5).default(0),
  /** Null: the web app picks one from the name. */
  icon: z.enum(SERVICE_ICONS).nullish(),
  /** Whole dinars. An empty field means no price. */
  price: z
    .union([z.literal('').transform(() => null), z.coerce.number().int().min(0).max(10_000_000)])
    .nullish(),
});
export type CreateServiceInput = z.infer<typeof createServiceSchema>;

export const updateServiceSchema = z.object({
  name: createServiceSchema.shape.name.optional(),
  durationMinutes: createServiceSchema.shape.durationMinutes.optional(),
  bufferMinutes: z.coerce.number().int().min(0).max(120).multipleOf(5).optional(),
  icon: createServiceSchema.shape.icon,
  price: createServiceSchema.shape.price,
  active: z.boolean().optional(),
});
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;

export interface ServiceDto {
  id: string;
  name: string;
  durationMinutes: number;
  bufferMinutes: number;
  /** A key of SERVICE_ICONS, or null to pick one from the name. */
  icon: string | null;
  /** Whole dinars, or null when the clinic gave no price. */
  price: number | null;
  active: boolean;
}

// ---------- Availability ----------

/** ISO weekdays: 1 = Monday ... 7 = Sunday. */
export const weekdaySchema = z.number().int().min(1).max(7);

export const availabilitySlotSchema = z
  .object({
    weekday: weekdaySchema,
    /** Minutes from midnight in the clinic's timezone. */
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
  })
  .refine((slot) => slot.endMinute > slot.startMinute, {
    message: 'End must be after start',
    path: ['endMinute'],
  });
export type AvailabilitySlot = z.infer<typeof availabilitySlotSchema>;

/** A dentist's whole week. Replaces what was there before. */
export const weeklyAvailabilitySchema = z
  .object({ slots: z.array(availabilitySlotSchema).max(50) })
  .superRefine(({ slots }, ctx) => {
    const sorted = slots
      .map((slot, index) => ({ ...slot, index }))
      .sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const cur = sorted[i];
      if (cur.weekday === prev.weekday && cur.startMinute < prev.endMinute) {
        ctx.addIssue({
          code: 'custom',
          message: 'Time ranges overlap',
          path: ['slots', cur.index, 'startMinute'],
        });
      }
    }
  });
export type WeeklyAvailabilityInput = z.infer<typeof weeklyAvailabilitySchema>;

/** "09:30" <-> 570 */
export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}
