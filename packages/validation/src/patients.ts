import { z } from 'zod';

export const contactChannelSchema = z.enum(['PHONE', 'SMS', 'EMAIL', 'WHATSAPP']);
export type ContactChannel = z.infer<typeof contactChannelSchema>;

/**
 * Normalizes Algerian numbers to E.164: "0555 12 34 56" -> "+213555123456",
 * "00213 555..." -> "+213555...". Other numbers keep their digits and "+".
 */
export function normalizePhone(input: string): string {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('+')) return `+${digits}`;
  if (digits.startsWith('00')) return `+${digits.slice(2)}`;
  if (digits.length === 10 && digits.startsWith('0')) return `+213${digits.slice(1)}`;
  if (digits.length === 9 && /^[5-7]/.test(digits)) return `+213${digits}`;
  return digits;
}

/** "+213555123456" -> "0555 12 34 56" for display; others unchanged. */
export function formatPhone(phone: string): string {
  const m = /^\+213(\d{9})$/.exec(phone);
  if (!m) return phone;
  const local = `0${m[1]}`;
  return `${local.slice(0, 4)} ${local.slice(4, 6)} ${local.slice(6, 8)} ${local.slice(8)}`;
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullish();

/** A phone number as people type it, normalized. */
export const phoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(30)
  .transform(normalizePhone)
  .pipe(z.string().regex(/^\+?\d{6,15}$/));

export const patientSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: phoneSchema,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .transform((v) => (v === '' ? null : v))
    .pipe(z.email().nullable())
    .nullish(),
  /** "YYYY-MM-DD" */
  dateOfBirth: z
    .union([z.iso.date(), z.literal('')])
    .transform((v) => (v === '' ? null : v))
    .nullish(),
  preferredChannel: contactChannelSchema.default('PHONE'),
  notes: optionalText(2000),
});
export type PatientInput = z.input<typeof patientSchema>;
export type PatientValues = z.output<typeof patientSchema>;

export const updatePatientSchema = patientSchema.partial().extend({
  // Without this, partial() would keep the default and reset the channel.
  preferredChannel: contactChannelSchema.optional(),
  archived: z.boolean().optional(),
  /** The patient does not want to be asked to come back. */
  recallOptOut: z.boolean().optional(),
});
export type UpdatePatientValues = z.output<typeof updatePatientSchema>;

export const patientListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  archived: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});
export type PatientListQuery = z.output<typeof patientListQuerySchema>;

export interface PatientDto {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  dateOfBirth: string | null;
  preferredChannel: ContactChannel;
  notes: string | null;
  recallOptOut: boolean;
  archived: boolean;
  createdAt: string;
}

export interface PatientListDto {
  items: PatientDto[];
  total: number;
  page: number;
  pageSize: number;
}
