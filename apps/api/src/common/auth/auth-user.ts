import type { Role } from '@dentalflow/database';
import type { ClinicPlanDto } from '@dentalflow/validation';
import type { Request } from 'express';

/** The logged-in user, resolved from the access token and the database. */
export interface AuthUser {
  userId: string;
  email: string;
  name: string;
  /** The clinic this session acts in. Always use this, never a request value. */
  organizationId: string;
  role: Role;
  /** What the clinic's plan allows, read again on each request. */
  plan: ClinicPlanDto;
  /** Manages DentalFlow itself. */
  platformAdmin: boolean;
}

export interface AccessTokenPayload {
  sub: string;
  org: string;
}

export type AuthenticatedRequest = Request & { user?: AuthUser };
