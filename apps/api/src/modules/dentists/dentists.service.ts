import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  type Dentist,
  type Invitation,
  type User,
} from '@dentalflow/database';
import type {
  AvailabilitySlot,
  CreateDentistInput,
  DentistDto,
  SavedDentistDto,
  UpdateDentistInput,
  WeeklyAvailabilityInput,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { InvitationsService } from '../invitations/invitations.service';

@Injectable()
export class DentistsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invitations: InvitationsService,
  ) {}

  async list(auth: AuthUser): Promise<DentistDto[]> {
    const dentists = await this.prisma.dentist.findMany({
      where: { organizationId: auth.organizationId },
      include: withAccount(),
      orderBy: [{ active: 'desc' }, { displayName: 'asc' }],
    });
    return dentists.map((d) => toDto(auth, d));
  }

  async get(auth: AuthUser, id: string): Promise<DentistDto> {
    return toDto(auth, await this.find(auth, id));
  }

  async create(
    auth: AuthUser,
    { inviteEmail, ...input }: CreateDentistInput,
  ): Promise<SavedDentistDto> {
    await this.checkAccount(auth, input.userId, inviteEmail);
    try {
      const { id } = await this.prisma.dentist.create({
        data: {
          organizationId: auth.organizationId,
          displayName: input.displayName,
          color: input.color,
          userId: input.userId ?? null,
        },
      });
      return await this.withInvitation(auth, id, inviteEmail);
    } catch (error) {
      throw mapUniqueError(error);
    }
  }

  async update(
    auth: AuthUser,
    id: string,
    { inviteEmail, ...input }: UpdateDentistInput,
  ): Promise<SavedDentistDto> {
    const dentist = await this.find(auth, id);
    await this.checkAccount(auth, input.userId, inviteEmail);
    if (inviteEmail && dentist.userId) {
      throw new ConflictException('This dentist already has an account');
    }
    try {
      await this.prisma.$transaction([
        this.prisma.dentist.update({ where: { id }, data: input }),
        // Linked to a member: a link sent before must not open a second account.
        ...(input.userId
          ? [
              this.prisma.invitation.updateMany({
                where: { dentistId: id, acceptedAt: null, revokedAt: null },
                data: { revokedAt: new Date() },
              }),
            ]
          : []),
      ]);
      return await this.withInvitation(auth, id, inviteEmail);
    } catch (error) {
      throw mapUniqueError(error);
    }
  }

  async getAvailability(
    auth: AuthUser,
    id: string,
  ): Promise<AvailabilitySlot[]> {
    await this.find(auth, id);
    return this.prisma.availability.findMany({
      where: { dentistId: id, organizationId: auth.organizationId },
      select: { weekday: true, startMinute: true, endMinute: true },
      orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
    });
  }

  /** Replaces the dentist's whole week in one transaction. */
  async setAvailability(
    auth: AuthUser,
    id: string,
    input: WeeklyAvailabilityInput,
  ): Promise<AvailabilitySlot[]> {
    await this.find(auth, id);
    await this.prisma.$transaction([
      this.prisma.availability.deleteMany({
        where: { dentistId: id, organizationId: auth.organizationId },
      }),
      this.prisma.availability.createMany({
        data: input.slots.map((slot) => ({
          ...slot,
          dentistId: id,
          organizationId: auth.organizationId,
        })),
      }),
    ]);
    return this.getAvailability(auth, id);
  }

  /** Scoped by clinic: another clinic's dentist is "not found". */
  private async find(auth: AuthUser, id: string) {
    const dentist = await this.prisma.dentist.findFirst({
      where: { id, organizationId: auth.organizationId },
      include: withAccount(),
    });
    if (!dentist) throw new NotFoundException('Dentist not found');
    return dentist;
  }

  /** Everything that can refuse the account, before anything is saved. */
  private async checkAccount(
    auth: AuthUser,
    userId: string | null | undefined,
    inviteEmail: string | undefined,
  ): Promise<void> {
    if (userId && inviteEmail) {
      throw new BadRequestException(
        'Link a member or invite someone, not both',
      );
    }
    if (userId) await this.assertMember(auth, userId);
    if (inviteEmail) await this.invitations.assertNotMember(auth, inviteEmail);
  }

  private async withInvitation(
    auth: AuthUser,
    id: string,
    email: string | undefined,
  ): Promise<SavedDentistDto> {
    const invitation = email
      ? await this.invitations.create(auth, { email, role: 'DENTIST' }, id)
      : null;
    return { ...(await this.get(auth, id)), invitation };
  }

  private async assertMember(auth: AuthUser, userId: string): Promise<void> {
    const membership = await this.prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId, organizationId: auth.organizationId },
      },
    });
    if (!membership) {
      throw new BadRequestException('This person is not in your clinic');
    }
  }
}

function mapUniqueError(error: unknown): unknown {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    return new ConflictException('This member already has a dentist profile');
  }
  return error;
}

/** The linked member, and the invitation that still waits for an answer. */
function withAccount() {
  return {
    user: true,
    invitations: {
      where: {
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      take: 1,
    },
  } satisfies Prisma.DentistInclude;
}

function toDto(
  auth: AuthUser,
  dentist: Dentist & { user: User | null; invitations: Invitation[] },
): DentistDto {
  const [invitation] = dentist.invitations;
  return {
    id: dentist.id,
    displayName: dentist.displayName,
    color: dentist.color,
    active: dentist.active,
    userId: dentist.userId,
    userName: dentist.user?.name ?? null,
    invited:
      auth.role === 'OWNER' && invitation && !dentist.userId
        ? {
            email: invitation.email,
            expiresAt: invitation.expiresAt.toISOString(),
          }
        : null,
  };
}
