import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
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
import {
  assertFeature,
  mayChangeData,
  PlanException,
} from '../../common/plan/clinic-plan';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { copyClinicHours } from './clinic-hours';
import { InvitationsService } from '../invitations/invitations.service';
import { PlansService } from '../plans/plans.service';

@Injectable()
export class DentistsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invitations: InvitationsService,
    private readonly plans: PlansService,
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
      const id = await this.prisma.$transaction(async (tx) => {
        await this.plans.assertRoom(tx, auth.organizationId, 'dentists');
        const dentist = await tx.dentist.create({
          data: {
            organizationId: auth.organizationId,
            displayName: input.displayName,
            color: input.color,
            userId: input.userId ?? null,
          },
        });
        await copyClinicHours(tx, auth.organizationId, [dentist.id]);
        return dentist.id;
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
    const onlyArchives =
      input.active === false && Object.keys(input).length === 1 && !inviteEmail;
    if (!mayChangeData(auth.plan.state) && !onlyArchives) {
      throw new PlanException({ code: 'PLAN_EXPIRED' });
    }
    const dentist = await this.find(auth, id);
    await this.checkAccount(auth, input.userId, inviteEmail);
    if (inviteEmail && dentist.userId) {
      throw new ConflictException('This dentist already has an account');
    }
    try {
      await this.prisma.$transaction(async (tx) => {
        if (input.active && !dentist.active) {
          await this.plans.assertRoom(tx, auth.organizationId, 'dentists');
        }
        await tx.dentist.update({ where: { id }, data: input });
        // Linked to a member: a link sent before must not open a second account.
        if (input.userId) {
          await tx.invitation.updateMany({
            where: { dentistId: id, acceptedAt: null, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      });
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

  /** Replaces the dentist's whole week; from now on it is their own. */
  async setAvailability(
    auth: AuthUser,
    id: string,
    input: WeeklyAvailabilityInput,
  ): Promise<AvailabilitySlot[]> {
    await this.assertMayEditHours(auth, id);
    await this.prisma.$transaction([
      this.prisma.dentist.update({
        where: { id },
        data: { customHours: true },
      }),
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

  /** Back to the clinic's hours, now and whenever those change. */
  async followClinicHours(
    auth: AuthUser,
    id: string,
  ): Promise<AvailabilitySlot[]> {
    await this.assertMayEditHours(auth, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.dentist.update({ where: { id }, data: { customHours: false } });
      await copyClinicHours(tx, auth.organizationId, [id]);
    });
    return this.getAvailability(auth, id);
  }

  getClinicHours(auth: AuthUser): Promise<AvailabilitySlot[]> {
    return this.prisma.clinicHours.findMany({
      where: { organizationId: auth.organizationId },
      select: { weekday: true, startMinute: true, endMinute: true },
      orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
    });
  }

  /** Replaces the clinic's week, also for every dentist without their own hours. */
  async setClinicHours(
    auth: AuthUser,
    { slots }: WeeklyAvailabilityInput,
  ): Promise<AvailabilitySlot[]> {
    const { organizationId } = auth;
    await this.prisma.$transaction(async (tx) => {
      await tx.clinicHours.deleteMany({ where: { organizationId } });
      await tx.clinicHours.createMany({
        data: slots.map((slot) => ({ ...slot, organizationId })),
      });
      const followers = await tx.dentist.findMany({
        where: { organizationId, customHours: false },
        select: { id: true },
      });
      await copyClinicHours(
        tx,
        organizationId,
        followers.map((d) => d.id),
      );
    });
    return this.getClinicHours(auth);
  }

  /** The owner changes anyone's hours, a dentist only their own. */
  private async assertMayEditHours(auth: AuthUser, id: string): Promise<void> {
    const dentist = await this.find(auth, id);
    if (auth.role !== 'OWNER' && dentist.userId !== auth.userId) {
      throw new ForbiddenException('You can only change your own hours');
    }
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
    if (inviteEmail) {
      assertFeature(auth.plan, 'DENTIST_ACCOUNTS');
      await this.invitations.assertNotMember(auth, inviteEmail);
    }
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
    customHours: dentist.customHours,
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
