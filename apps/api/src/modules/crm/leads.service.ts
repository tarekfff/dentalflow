import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@dentalflow/database';
import {
  WON_ON_BOARD_DAYS,
  type AppointmentDto,
  type BookLeadValues,
  type CreateInteractionValues,
  type CreateLeadValues,
  type InteractionDto,
  type LeadDetailDto,
  type LeadDto,
  type LeadListQuery,
  type MoveLeadInput,
  type UpdateLeadValues,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AppointmentsService } from '../appointments/appointments.service';

const DAY_MS = 86_400_000;

const include = {
  service: { select: { id: true, name: true, icon: true, price: true } },
  appointment: { select: { id: true, startsAt: true } },
} satisfies Prisma.LeadInclude;

type LeadRow = Prisma.LeadGetPayload<{ include: typeof include }>;

/** A calendar date ("YYYY-MM-DD") as stored in a DATE column. */
const toDate = (value: string) => new Date(`${value}T00:00:00.000Z`);

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly appointments: AppointmentsService,
  ) {}

  async list(auth: AuthUser, query: LeadListQuery): Promise<LeadDto[]> {
    const words = query.q?.split(/\s+/).filter(Boolean) ?? [];
    const rows = await this.prisma.lead.findMany({
      where: {
        organizationId: auth.organizationId,
        patientId: query.patientId,
        ...(query.scope === 'lost'
          ? { stage: 'LOST' }
          : {
              OR: [
                { stage: { in: ['NEW', 'CONTACTED', 'BOOKED'] } },
                {
                  stage: 'WON',
                  stageChangedAt: {
                    gte: new Date(Date.now() - WON_ON_BOARD_DAYS * DAY_MS),
                  },
                },
              ],
            }),
        AND: words.map((word) => ({
          OR: [
            { firstName: { contains: word, mode: 'insensitive' as const } },
            { lastName: { contains: word, mode: 'insensitive' as const } },
            { phone: { contains: word.replace(/^0/, '') } },
            {
              service: {
                name: { contains: word, mode: 'insensitive' as const },
              },
            },
          ],
        })),
      },
      include,
      orderBy: [{ stageChangedAt: 'desc' }, { id: 'desc' }],
      take: 500,
    });
    return rows.map((row) => toDto(row, auth));
  }

  async get(auth: AuthUser, id: string): Promise<LeadDetailDto> {
    const row = await this.prisma.lead.findFirst({
      where: { id, organizationId: auth.organizationId },
      include: {
        ...include,
        createdBy: { select: { name: true } },
        interactions: {
          include: { createdBy: { select: { name: true } } },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 100,
        },
      },
    });
    if (!row) throw new NotFoundException('Request not found');
    return {
      ...toDto(row, auth),
      createdBy: row.createdBy?.name ?? null,
      interactions: row.interactions.map(toInteractionDto),
    };
  }

  async create(auth: AuthUser, input: CreateLeadValues): Promise<LeadDto> {
    await this.checkRefs(auth, input);
    const { nextActionOn, ...rest } = input;
    const row = await this.prisma.lead.create({
      data: {
        ...rest,
        nextActionOn: nextActionOn ? toDate(nextActionOn) : null,
        organizationId: auth.organizationId,
        createdById: auth.userId,
      },
      include,
    });
    return toDto(row, auth);
  }

  async update(
    auth: AuthUser,
    id: string,
    input: UpdateLeadValues,
  ): Promise<LeadDto> {
    const current = await this.find(auth, id);
    await this.checkRefs(auth, input);
    const { nextActionOn, ...rest } = input;
    const row = await this.prisma.lead.update({
      where: { id: current.id },
      data: {
        ...rest,
        ...(nextActionOn === undefined
          ? {}
          : { nextActionOn: nextActionOn ? toDate(nextActionOn) : null }),
      },
      include,
    });
    return toDto(row, auth);
  }

  /** For someone who asks to be forgotten, or a request entered twice. The patient's record stays. */
  async remove(auth: AuthUser, id: string): Promise<void> {
    await this.prisma.lead.delete({
      where: { id: (await this.find(auth, id)).id },
    });
  }

  async move(
    auth: AuthUser,
    id: string,
    input: MoveLeadInput,
  ): Promise<LeadDto> {
    const current = await this.find(auth, id);
    if (current.stage === input.stage && input.stage !== 'LOST') {
      return toDto(current, auth);
    }
    const closed = input.stage === 'WON' || input.stage === 'LOST';
    const row = await this.prisma.lead.update({
      where: { id: current.id },
      data: {
        stage: input.stage,
        stageChangedAt: new Date(),
        lostReason: input.stage === 'LOST' ? input.lostReason : null,
        // Only a booked or won request keeps its visit. The visit itself does not change.
        ...(input.stage === 'WON' ? {} : { appointmentId: null }),
        ...(closed ? { nextActionOn: null } : {}),
      },
      include,
    });
    return toDto(row, auth);
  }

  /** A note, or a try to reach the person: reaching a new one makes the request "contacted". */
  async log(
    auth: AuthUser,
    id: string,
    input: CreateInteractionValues,
  ): Promise<LeadDetailDto> {
    const lead = await this.find(auth, id);
    const reached = input.kind === 'CALL' || input.kind === 'WHATSAPP';
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.interaction.create({
        data: {
          organizationId: auth.organizationId,
          leadId: lead.id,
          kind: input.kind,
          note: input.note ?? null,
          createdById: auth.userId,
        },
      });
      if (input.kind === 'NOTE') return;
      await tx.lead.update({
        where: { id: lead.id },
        data: { contactAttempts: { increment: 1 }, lastContactedAt: now },
      });
      if (reached) {
        await tx.lead.updateMany({
          where: { id: lead.id, stage: 'NEW' },
          data: { stage: 'CONTACTED', stageChangedAt: now },
        });
      }
    });
    return this.get(auth, id);
  }

  /** Books a visit for the person, who gets a patient record first if they have none. */
  async book(
    auth: AuthUser,
    id: string,
    { lastName, ...visit }: BookLeadValues,
  ): Promise<AppointmentDto> {
    const lead = await this.find(auth, id);
    if (lead.stage === 'BOOKED' || lead.stage === 'WON') {
      throw new ConflictException('This request was already booked or closed');
    }
    const patientId =
      lead.patientId ??
      (await this.openRecord(auth, lead, lead.lastName ?? lastName ?? null));
    return this.appointments.create(
      auth,
      { ...visit, patientId },
      { leadId: lead.id },
    );
  }

  private async openRecord(
    auth: AuthUser,
    lead: LeadRow,
    lastName: string | null,
  ): Promise<string> {
    if (!lastName) throw new BadRequestException('The last name is missing');
    const { organizationId } = auth;
    const { firstName, phone } = lead;
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.patient.findFirst({
        where: {
          organizationId,
          phone,
          firstName: { equals: firstName, mode: 'insensitive' },
          lastName: { equals: lastName, mode: 'insensitive' },
        },
        orderBy: { createdAt: 'asc' },
      });
      const { id } = existing
        ? await tx.patient.update({
            where: { id: existing.id },
            data: { archivedAt: null },
          })
        : await tx.patient.create({
            data: {
              organizationId,
              firstName,
              lastName,
              phone,
              preferredChannel:
                lead.source === 'WHATSAPP' ? 'WHATSAPP' : 'PHONE',
            },
          });
      await tx.lead.update({
        where: { id: lead.id },
        data: { patientId: id, lastName },
      });
      return id;
    });
  }

  private async find(auth: AuthUser, id: string): Promise<LeadRow> {
    const row = await this.prisma.lead.findFirst({
      where: { id, organizationId: auth.organizationId },
      include,
    });
    if (!row) throw new NotFoundException('Request not found');
    return row;
  }

  /** Treatment and patient must belong to the logged-in clinic. */
  private async checkRefs(
    { organizationId }: AuthUser,
    refs: { serviceId?: string | null; patientId?: string | null },
  ): Promise<void> {
    const [service, patient] = await Promise.all([
      refs.serviceId
        ? this.prisma.service.findFirst({
            where: { id: refs.serviceId, organizationId },
          })
        : true,
      refs.patientId
        ? this.prisma.patient.findFirst({
            where: { id: refs.patientId, organizationId },
          })
        : true,
    ]);
    if (!service) throw new BadRequestException('Unknown service');
    if (!patient) throw new BadRequestException('Unknown patient');
  }
}

export function toInteractionDto(row: {
  id: string;
  kind: InteractionDto['kind'];
  note: string | null;
  createdAt: Date;
  createdBy: { name: string } | null;
}): InteractionDto {
  return {
    id: row.id,
    kind: row.kind,
    note: row.note,
    by: row.createdBy?.name ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function toDto(row: LeadRow, auth: AuthUser): LeadDto {
  return {
    id: row.id,
    stage: row.stage,
    firstName: row.firstName,
    lastName: row.lastName,
    phone: row.phone,
    source: row.source,
    note: row.note,
    nextActionOn: row.nextActionOn?.toISOString().slice(0, 10) ?? null,
    lostReason: row.lostReason,
    contactAttempts: row.contactAttempts,
    lastContactedAt: row.lastContactedAt?.toISOString() ?? null,
    stageChangedAt: row.stageChangedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    value: auth.role === 'OWNER' ? (row.service?.price ?? null) : null,
    patientId: row.patientId,
    service: row.service && {
      id: row.service.id,
      name: row.service.name,
      icon: row.service.icon,
    },
    appointment: row.appointment && {
      id: row.appointment.id,
      startsAt: row.appointment.startsAt.toISOString(),
    },
  };
}
