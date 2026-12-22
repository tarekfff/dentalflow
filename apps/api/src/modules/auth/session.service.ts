import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Membership, Organization, User } from '@dentalflow/database';
import type { AuthResponse, SessionUserDto } from '@dentalflow/validation';
import type { AccessTokenPayload } from '../../common/auth/auth-user';

type MembershipWithRelations = Membership & {
  user: User;
  organization: Organization;
};

/** Issues access tokens scoped to one clinic membership. */
@Injectable()
export class SessionService {
  constructor(private readonly jwt: JwtService) {}

  async issue(membership: MembershipWithRelations): Promise<AuthResponse> {
    const payload: AccessTokenPayload = {
      sub: membership.userId,
      org: membership.organizationId,
    };
    return {
      accessToken: await this.jwt.signAsync(payload),
      user: toSessionUser(membership),
    };
  }
}

export function toSessionUser(
  membership: MembershipWithRelations,
): SessionUserDto {
  const { user, organization } = membership;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: membership.role,
    organization: {
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      timezone: organization.timezone,
    },
  };
}
