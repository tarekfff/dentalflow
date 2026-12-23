import { z } from 'zod';
import type { ClinicPlanDto } from './plans';

export const roleSchema = z.enum(['OWNER', 'DENTIST', 'RECEPTIONIST']);
export type Role = z.infer<typeof roleSchema>;

/** Roles an owner can invite. A clinic has owners only by signing up. */
export const invitableRoleSchema = z.enum(['DENTIST', 'RECEPTIONIST']);

// No custom messages here: the API returns Zod's defaults, and the web app
// passes its own French error map when it validates a form.
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
const passwordSchema = z.string().min(8).max(128);
const nameSchema = z.string().trim().min(1).max(120);

export const signUpSchema = z.object({
  clinicName: nameSchema,
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
  /** Picks the clinic when the user belongs to several. */
  organizationSlug: z.string().trim().min(1).optional(),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const createInvitationSchema = z.object({
  email: emailSchema,
  role: invitableRoleSchema,
});
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;

export const acceptInvitationSchema = z.object({
  token: z.string().min(1),
  /** Required when the email has no account yet. */
  name: nameSchema.optional(),
  password: passwordSchema,
});
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;

export interface OrganizationDto {
  id: string;
  name: string;
  slug: string;
  timezone: string;
}

export interface SessionUserDto {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** Manages DentalFlow itself: every clinic's plan, the prices and the trial. */
  platformAdmin: boolean;
  organization: OrganizationDto;
  /** What the clinic's plan allows. */
  plan: ClinicPlanDto;
}

export interface AuthResponse {
  accessToken: string;
  user: SessionUserDto;
}

export interface MemberDto {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: Role;
  joinedAt: string;
}

export interface InvitationDto {
  id: string;
  email: string;
  role: Role;
  expiresAt: string;
  createdAt: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
}

/** Returned once, when an invitation is created. */
export interface CreatedInvitationDto extends InvitationDto {
  token: string;
  /** What to send to the person: APP_URL and the token. */
  link: string;
}

/** What the invite page shows before the person accepts. */
export interface InvitationPreviewDto {
  email: string;
  role: Role;
  organizationName: string;
  hasAccount: boolean;
  /** Name of the dentist profile that waits for this person, if any. */
  dentistName: string | null;
}
