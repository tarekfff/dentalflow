import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type {
  AuthResponse,
  LoginInput,
  SessionUserDto,
  SignUpInput,
} from '@dentalflow/validation';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { AuthUser } from '../../common/auth/auth-user';
import { PasswordService } from './password.service';
import { SessionService, toSessionUser } from './session.service';
import { randomSlugSuffix, slugify } from './slug';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
  ) {}

  /** Creates a clinic and its owner, and logs the owner in. */
  async signUp(input: SignUpInput): Promise<AuthResponse> {
    const existing = await this.prisma.user.findUnique({
      where: { email: input.email },
    });
    if (existing) {
      throw new ConflictException('An account already uses this email');
    }

    const passwordHash = await this.passwords.hash(input.password);
    const slug = await this.uniqueSlug(input.clinicName);

    const membership = await this.prisma.membership.create({
      data: {
        role: 'OWNER',
        organization: { create: { name: input.clinicName, slug } },
        user: {
          create: { email: input.email, name: input.name, passwordHash },
        },
      },
      include: { user: true, organization: true },
    });
    return this.sessions.issue(membership);
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
    });
    const valid = await this.passwords.verify(
      input.password,
      user?.passwordHash,
    );
    if (!user || !valid) {
      throw new UnauthorizedException('Wrong email or password');
    }

    const membership = await this.prisma.membership.findFirst({
      where: {
        userId: user.id,
        ...(input.organizationSlug
          ? { organization: { slug: input.organizationSlug } }
          : {}),
      },
      orderBy: { createdAt: 'asc' },
      include: { user: true, organization: true },
    });
    if (!membership) {
      throw new ForbiddenException('This account has no access to a clinic');
    }
    return this.sessions.issue(membership);
  }

  async me(auth: AuthUser): Promise<SessionUserDto> {
    const membership = await this.prisma.membership.findUniqueOrThrow({
      where: {
        userId_organizationId: {
          userId: auth.userId,
          organizationId: auth.organizationId,
        },
      },
      include: { user: true, organization: true },
    });
    return toSessionUser(membership);
  }

  private async uniqueSlug(clinicName: string): Promise<string> {
    const base = slugify(clinicName);
    let slug = base;
    while (await this.prisma.organization.findUnique({ where: { slug } })) {
      slug = `${base}-${randomSlugSuffix()}`;
    }
    return slug;
  }
}
