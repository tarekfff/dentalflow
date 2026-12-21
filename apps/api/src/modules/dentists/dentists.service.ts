import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Dentist, type User } from '@dentalflow/database';
import type {
  AvailabilitySlot,
  CreateDentistInput,
  DentistDto,
  UpdateDentistInput,
  WeeklyAvailabilityInput,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { PrismaService } from '../../infrastructure/database/prisma.service';

@Injectable()
export class DentistsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(auth: AuthUser): Promise<DentistDto[]> {
    const dentists = await this.prisma.dentist.findMany({
      where: { organizationId: auth.organizationId },
      include: { user: true },
      orderBy: [{ active: 'desc' }, { displayName: 'asc' }],
    });
    return dentists.map(toDto);
  }

  async get(auth: AuthUser, id: string): Promise<DentistDto> {
    return toDto(await this.find(auth, id));
  }

  async create(auth: AuthUser, input: CreateDentistInput): Promise<DentistDto> {
    if (input.userId) await this.assertMember(auth, input.userId);
    try {
      const dentist = await this.prisma.dentist.create({
        data: {
          organizationId: auth.organizationId,
          displayName: input.displayName,
          color: input.color,
          userId: input.userId ?? null,
        },
        include: { user: true },
      });
      return toDto(dentist);
    } catch (error) {
      throw mapUniqueError(error);
    }
  }

  async update(
    auth: AuthUser,
    id: string,
    input: UpdateDentistInput,
  ): Promise<DentistDto> {
    await this.find(auth, id);
    if (input.userId) await this.assertMember(auth, input.userId);
    try {
      const dentist = await this.prisma.dentist.update({
        where: { id },
        data: input,
        include: { user: true },
      });
      return toDto(dentist);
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
      include: { user: true },
    });
    if (!dentist) throw new NotFoundException('Dentist not found');
    return dentist;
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

function toDto(dentist: Dentist & { user: User | null }): DentistDto {
  return {
    id: dentist.id,
    displayName: dentist.displayName,
    color: dentist.color,
    active: dentist.active,
    userId: dentist.userId,
    userName: dentist.user?.name ?? null,
  };
}
