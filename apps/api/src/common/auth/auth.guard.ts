import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { toClinicPlan, withPlan } from '../plan/clinic-plan';
import type { AccessTokenPayload, AuthenticatedRequest } from './auth-user';
import { IS_PUBLIC_KEY } from './decorators';

/**
 * Global guard: every route needs a valid access token unless marked @Public().
 * The membership is re-read on each request, so a removed member loses access
 * at once and the clinic always comes from the database, not the request.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request.headers.authorization);
    if (!token) throw new UnauthorizedException();

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      throw new UnauthorizedException();
    }

    const membership = await this.prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: payload.sub,
          organizationId: payload.org,
        },
      },
      include: { user: true, organization: withPlan },
    });
    if (!membership) throw new UnauthorizedException();

    request.user = {
      userId: membership.userId,
      email: membership.user.email,
      name: membership.user.name,
      organizationId: membership.organizationId,
      role: membership.role,
      plan: toClinicPlan(membership.organization),
      platformAdmin: membership.user.platformAdmin,
    };
    return true;
  }
}

function extractBearerToken(header: string | undefined): string | undefined {
  const [type, token] = header?.split(' ') ?? [];
  return type === 'Bearer' && token ? token : undefined;
}
