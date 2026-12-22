import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@dentalflow/database';
import {
  FOLLOW_UP_TRANSITIONS,
  OPEN_FOLLOW_UP_STATUSES,
  type CreateFollowUpValues,
  type FollowUpActionInput,
  type FollowUpDto,
  type FollowUpListQuery,
  type UpdateFollowUpValues,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { PrismaService } from '../../infrastructure/database/prisma.service';

export const followUpInclude = {
  patient: {
    select: { id: true, firstName: true, lastName: true, phone: true },
  },
  dentist: { select: { id: true, displayName: true, color: true } },
  service: {
    select: { id: true, name: true, durationMinutes: true, icon: true },
  },
  assignedTo: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
  appointment: { select: { id: true, startsAt: true, status: true } },
} satisfies Prisma.FollowUpTaskInclude;

type FollowUpRow = Prisma.FollowUpTaskGetPayload<{
  include: typeof followUpInclude;
}>;

/** A calendar date ("YYYY-MM-DD") as stored in a DATE column. */
const toDate = (value: string) => new Date(`${value}T00:00:00.000Z`);

@Injectable()
export class FollowUpsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(auth: AuthUser, query: FollowUpListQuery): Promise<FollowUpDto[]> {
    const statusFilter: Prisma.FollowUpTaskWhereInput =
      query.scope === 'open'
        ? { status: { in: OPEN_FOLLOW_UP_STATUSES } }
        : query.scope === 'done'
          ? { status: { notIn: OPEN_FOLLOW_UP_STATUSES } }
          : {};
    const words = query.q?.split(/\s+/).filter(Boolean) ?? [];
    const rows = await this.prisma.followUpTask.findMany({
      where: {
        organizationId: auth.organizationId,
        ...statusFilter,
        patientId: query.patientId,
        assignedToId: query.assignedToId,
        ...(query.dueBefore
          ? { dueFrom: { lte: toDate(query.dueBefore) } }
          : {}),
        AND: words.map((word) => ({
          OR: [
            { reason: { contains: word, mode: 'insensitive' as const } },
            {
              patient: {
                firstName: { contains: word, mode: 'insensitive' as const },
              },
            },
            {
              patient: {
                lastName: { contains: word, mode: 'insensitive' as const },
              },
            },
            { patient: { phone: { contains: word.replace(/^0/, '') } } },
          ],
        })),
      },
      include: followUpInclude,
      orderBy:
        query.scope === 'done'
          ? [{ updatedAt: 'desc' }, { id: 'asc' }]
          : [{ dueFrom: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      take: 500,
    });
    return rows.map(toFollowUpDto);
  }

  async get(auth: AuthUser, id: string): Promise<FollowUpDto> {
    return toFollowUpDto(await this.find(auth, id));
  }

  async create(
    auth: AuthUser,
    input: CreateFollowUpValues,
  ): Promise<FollowUpDto> {
    const patient = await this.prisma.patient.findFirst({
      where: {
        id: input.patientId,
        organizationId: auth.organizationId,
        archivedAt: null,
      },
    });
    if (!patient) throw new BadRequestException('Unknown or archived patient');
    // A dentist asking for a return visit is the default "requested by".
    const dentistId =
      input.dentistId ??
      (
        await this.prisma.dentist.findFirst({
          where: { organizationId: auth.organizationId, userId: auth.userId },
          select: { id: true },
        })
      )?.id ??
      null;
    await this.checkRefs(auth, { ...input, dentistId });

    const row = await this.prisma.followUpTask.create({
      data: {
        organizationId: auth.organizationId,
        patientId: patient.id,
        kind: input.kind,
        reason: input.reason,
        dueFrom: toDate(input.dueFrom),
        dueTo: input.dueTo ? toDate(input.dueTo) : null,
        dentistId,
        serviceId: input.serviceId ?? null,
        assignedToId: input.assignedToId ?? null,
        createdById: auth.userId,
      },
      include: followUpInclude,
    });
    return toFollowUpDto(row);
  }

  async update(
    auth: AuthUser,
    id: string,
    input: UpdateFollowUpValues,
  ): Promise<FollowUpDto> {
    const current = await this.find(auth, id);
    if (!OPEN_FOLLOW_UP_STATUSES.includes(current.status)) {
      throw new ConflictException(
        `A ${current.status} follow-up cannot be edited`,
      );
    }
    await this.checkRefs(auth, input);
    const dueFrom = input.dueFrom ?? current.dueFrom.toISOString().slice(0, 10);
    const dueTo =
      input.dueTo === undefined
        ? (current.dueTo?.toISOString().slice(0, 10) ?? null)
        : input.dueTo;
    if (dueTo && dueTo < dueFrom) {
      throw new BadRequestException('The range must end after it starts');
    }
    const row = await this.prisma.followUpTask.update({
      where: { id: current.id },
      data: {
        kind: input.kind,
        reason: input.reason,
        dueFrom: toDate(dueFrom),
        dueTo: dueTo ? toDate(dueTo) : null,
        dentistId: input.dentistId,
        serviceId: input.serviceId,
        assignedToId: input.assignedToId,
      },
      include: followUpInclude,
    });
    return toFollowUpDto(row);
  }

  /** Logs a call (contacted / unreachable), postpones, completes or cancels. */
  async act(
    auth: AuthUser,
    id: string,
    input: FollowUpActionInput,
  ): Promise<FollowUpDto> {
    const current = await this.find(auth, id);
    if (!FOLLOW_UP_TRANSITIONS[current.status].includes(input.status)) {
      throw new ConflictException(
        `Cannot go from ${current.status} to ${input.status}`,
      );
    }
    const isCall =
      input.status === 'CONTACTED' || input.status === 'UNREACHABLE';
    const data: Prisma.FollowUpTaskUpdateInput = {
      status: input.status,
      ...(input.note !== undefined ? { lastNote: input.note || null } : {}),
      ...(isCall
        ? { contactAttempts: { increment: 1 }, lastContactedAt: new Date() }
        : {}),
    };
    if (input.status === 'POSTPONED' && input.postponeTo) {
      const due = toDate(input.postponeTo);
      // Keep the length of a range when it moves.
      const span = current.dueTo
        ? current.dueTo.getTime() - current.dueFrom.getTime()
        : null;
      data.dueFrom = due;
      data.dueTo = span === null ? null : new Date(due.getTime() + span);
    }
    const row = await this.prisma.followUpTask.update({
      where: { id: current.id },
      data,
      include: followUpInclude,
    });
    return toFollowUpDto(row);
  }

  private async find(auth: AuthUser, id: string): Promise<FollowUpRow> {
    const row = await this.prisma.followUpTask.findFirst({
      where: { id, organizationId: auth.organizationId },
      include: followUpInclude,
    });
    if (!row) throw new NotFoundException('Follow-up not found');
    return row;
  }

  /** Dentist, service and assignee must belong to the logged-in clinic. */
  private async checkRefs(
    auth: AuthUser,
    refs: {
      dentistId?: string | null;
      serviceId?: string | null;
      assignedToId?: string | null;
    },
  ): Promise<void> {
    const organizationId = auth.organizationId;
    const [dentist, service, member] = await Promise.all([
      refs.dentistId
        ? this.prisma.dentist.findFirst({
            where: { id: refs.dentistId, organizationId },
          })
        : true,
      refs.serviceId
        ? this.prisma.service.findFirst({
            where: { id: refs.serviceId, organizationId },
          })
        : true,
      refs.assignedToId
        ? this.prisma.membership.findFirst({
            where: { userId: refs.assignedToId, organizationId },
          })
        : true,
    ]);
    if (!dentist) throw new BadRequestException('Unknown dentist');
    if (!service) throw new BadRequestException('Unknown service');
    if (!member) throw new BadRequestException('Unknown team member');
  }
}

export function toFollowUpDto(row: FollowUpRow): FollowUpDto {
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    reason: row.reason,
    dueFrom: row.dueFrom.toISOString().slice(0, 10),
    dueTo: row.dueTo?.toISOString().slice(0, 10) ?? null,
    contactAttempts: row.contactAttempts,
    lastContactedAt: row.lastContactedAt?.toISOString() ?? null,
    lastNote: row.lastNote,
    patient: row.patient,
    dentist: row.dentist,
    service: row.service,
    assignedTo: row.assignedTo,
    appointment: row.appointment
      ? {
          id: row.appointment.id,
          startsAt: row.appointment.startsAt.toISOString(),
          status: row.appointment.status,
        }
      : null,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
  };
}
