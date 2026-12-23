import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Invitation } from '@dentalflow/database';
import {
  DENTIST_COLORS,
  type AcceptInvitationInput,
  type AuthResponse,
  type CreateInvitationInput,
  type CreatedInvitationDto,
  type InvitationDto,
  type InvitationPreviewDto,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import {
  assertFeature,
  mayChangeData,
  PlanException,
  planState,
  toClinicPlan,
  withPlan,
} from '../../common/plan/clinic-plan';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import { PasswordService } from '../auth/password.service';
import { copyClinicHours } from '../dentists/clinic-hours';
import { SessionService } from '../auth/session.service';
import { PlansService } from '../plans/plans.service';

const INVITATION_TTL_DAYS = 7;

const ROLE_LABELS = {
  OWNER: 'propriétaire',
  DENTIST: 'dentiste',
  RECEPTIONIST: 'réceptionniste',
};

@Injectable()
export class InvitationsService {
  private readonly logger = new Logger(InvitationsService.name);
  private readonly appUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly plans: PlansService,
    config: ConfigService,
  ) {
    this.appUrl = (
      config.get<string>('APP_URL') ?? 'http://localhost:3000'
    ).replace(/\/$/, '');
  }

  /**
   * Invites someone to the current clinic and emails them a link.
   * `dentistId` is a profile of this clinic, already checked by the caller.
   */
  async create(
    auth: AuthUser,
    input: CreateInvitationInput,
    dentistId: string | null = null,
  ): Promise<CreatedInvitationDto> {
    if (input.role === 'DENTIST') assertFeature(auth.plan, 'DENTIST_ACCOUNTS');
    await this.assertNotMember(auth, input.email);

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 86_400_000);

    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: auth.organizationId },
    });
    const invitation = await this.prisma.$transaction(async (tx) => {
      // A new invite replaces any pending one for the same email or profile.
      await tx.invitation.updateMany({
        where: {
          organizationId: auth.organizationId,
          OR: [{ email: input.email }, ...(dentistId ? [{ dentistId }] : [])],
          acceptedAt: null,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
      // A dentist who has a profile is counted already.
      if (!dentistId) {
        await this.plans.assertRoom(
          tx,
          auth.organizationId,
          input.role === 'DENTIST' ? 'dentists' : 'receptionists',
        );
      }
      return tx.invitation.create({
        data: {
          organizationId: auth.organizationId,
          email: input.email,
          role: input.role,
          tokenHash: hashToken(token),
          invitedById: auth.userId,
          dentistId,
          expiresAt,
        },
      });
    });

    const link = `${this.appUrl}/invite/${token}`;
    try {
      await this.mail.send({
        to: input.email,
        subject: `${auth.name} vous invite à rejoindre ${organization.name} sur DentalFlow`,
        text: [
          `${auth.name} vous invite à rejoindre ${organization.name} sur DentalFlow en tant que ${ROLE_LABELS[input.role]}.`,
          '',
          `Accepter l'invitation : ${link}`,
          '',
          `Ce lien expire dans ${INVITATION_TTL_DAYS} jours.`,
        ].join('\n'),
      });
    } catch (error) {
      // The owner still gets the link in the response and can share it.
      this.logger.warn(
        `Could not email invitation ${invitation.id}: ${(error as Error).message}`,
      );
    }

    return { ...toDto(invitation), token, link };
  }

  async assertNotMember(auth: AuthUser, email: string): Promise<void> {
    const member = await this.prisma.membership.findFirst({
      where: { organizationId: auth.organizationId, user: { email } },
    });
    if (member) {
      throw new ConflictException('This person is already in your clinic');
    }
  }

  list(auth: AuthUser): Promise<InvitationDto[]> {
    return this.prisma.invitation
      .findMany({
        where: { organizationId: auth.organizationId },
        orderBy: { createdAt: 'desc' },
      })
      .then((rows) => rows.map(toDto));
  }

  async revoke(auth: AuthUser, id: string): Promise<void> {
    // Scoped by clinic: another clinic's invitation is simply "not found".
    const { count } = await this.prisma.invitation.updateMany({
      where: {
        id,
        organizationId: auth.organizationId,
        acceptedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Invitation not found');
  }

  async preview(token: string): Promise<InvitationPreviewDto> {
    const invitation = await this.findUsable(token);
    const user = await this.prisma.user.findUnique({
      where: { email: invitation.email },
    });
    return {
      email: invitation.email,
      role: invitation.role,
      organizationName: invitation.organization.name,
      hasAccount: user !== null,
      dentistName: invitation.dentist?.displayName ?? null,
    };
  }

  /**
   * Accepts an invitation. A new person sets a name and password; a person
   * who already has an account confirms it with their password.
   */
  async accept(input: AcceptInvitationInput): Promise<AuthResponse> {
    const invitation = await this.findUsable(input.token);
    if (!mayChangeData(planState(invitation.organization))) {
      throw new PlanException({ code: 'PLAN_EXPIRED' });
    }
    const existing = await this.prisma.user.findUnique({
      where: { email: invitation.email },
    });

    let userId: string;
    if (existing) {
      const valid = await this.passwords.verify(
        input.password,
        existing.passwordHash,
      );
      if (!valid) throw new UnauthorizedException('Wrong password');
      userId = existing.id;
    } else {
      if (!input.name) {
        throw new BadRequestException('Name is required to create an account');
      }
      const user = await this.prisma.user.create({
        data: {
          email: invitation.email,
          name: input.name,
          passwordHash: await this.passwords.hash(input.password),
        },
      });
      userId = user.id;
    }

    const membership = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.invitation.updateMany({
        where: { id: invitation.id, acceptedAt: null, revokedAt: null },
        data: { acceptedAt: new Date() },
      });
      if (claimed.count === 0) {
        throw new GoneException('This invitation is no longer valid');
      }
      const already = await tx.membership.findUnique({
        where: {
          userId_organizationId: {
            userId,
            organizationId: invitation.organizationId,
          },
        },
      });
      if (already) {
        throw new ConflictException('You are already in this clinic');
      }
      if (invitation.role === 'RECEPTIONIST') {
        await this.plans.assertRoom(
          tx,
          invitation.organizationId,
          'receptionists',
        );
      }
      const membership = await tx.membership.create({
        data: {
          userId,
          organizationId: invitation.organizationId,
          role: invitation.role,
        },
        include: { user: true, organization: withPlan },
      });
      if (invitation.role === 'DENTIST') {
        assertFeature(
          toClinicPlan(membership.organization),
          'DENTIST_ACCOUNTS',
        );
        // The profile the owner made for them, or a new one.
        const linked = invitation.dentistId
          ? await tx.dentist.updateMany({
              where: {
                id: invitation.dentistId,
                organizationId: invitation.organizationId,
                userId: null,
              },
              data: { userId },
            })
          : { count: 0 };
        if (linked.count === 0) {
          await this.plans.assertRoom(
            tx,
            invitation.organizationId,
            'dentists',
          );
          const count = await tx.dentist.count({
            where: { organizationId: invitation.organizationId },
          });
          const dentist = await tx.dentist.create({
            data: {
              organizationId: invitation.organizationId,
              userId,
              displayName: membership.user.name,
              color: DENTIST_COLORS[count % DENTIST_COLORS.length],
            },
          });
          await copyClinicHours(tx, invitation.organizationId, [dentist.id]);
        }
      }
      return membership;
    });

    return this.sessions.issue(membership);
  }

  private async findUsable(token: string) {
    const invitation = await this.prisma.invitation.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { organization: true, dentist: true },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (statusOf(invitation) !== 'pending') {
      throw new GoneException('This invitation is no longer valid');
    }
    return invitation;
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function statusOf(invitation: Invitation): InvitationDto['status'] {
  if (invitation.acceptedAt) return 'accepted';
  if (invitation.revokedAt) return 'revoked';
  if (invitation.expiresAt.getTime() <= Date.now()) return 'expired';
  return 'pending';
}

function toDto(invitation: Invitation): InvitationDto {
  return {
    id: invitation.id,
    email: invitation.email,
    role: invitation.role,
    expiresAt: invitation.expiresAt.toISOString(),
    createdAt: invitation.createdAt.toISOString(),
    status: statusOf(invitation),
  };
}
