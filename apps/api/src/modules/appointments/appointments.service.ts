import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@dentalflow/database';
import {
  OPEN_FOLLOW_UP_STATUSES,
  OPEN_STATUSES,
  STATUS_TRANSITIONS,
  zonedDate,
  type AppointmentDto,
  type AppointmentHistoryDto,
  type AppointmentListQuery,
  type CancelAppointmentInput,
  type CreateAppointmentValues,
  type FreeSlotDto,
  type FreeSlotsQuery,
  type MoveAppointmentValues,
  type UpdateAppointmentStatusInput,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';

/** The clinic to act in: a logged-in member, or the public booking page. */
export type ClinicScope = Pick<AuthUser, 'organizationId'> & {
  userId?: string | null;
  /** Who acts when there is no user: the patient (booking page) or the system. */
  actor?: 'PATIENT' | 'SYSTEM';
};

export const hashManageToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

const snapshot = (a: {
  startsAt: Date;
  endsAt: Date;
  dentistId: string;
  status: string;
}) => ({
  startsAt: a.startsAt.toISOString(),
  endsAt: a.endsAt.toISOString(),
  dentistId: a.dentistId,
  status: a.status,
});
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { bookRequest, reopenRequest, winRequest } from '../crm/lead-visits';
import { NotificationsQueue } from '../notifications/notifications.queue';
import { StockUseService } from '../stock/stock-use.service';
import { computeFreeSlots, withinWorkingHours } from './slots';

const include = {
  patient: {
    select: { id: true, firstName: true, lastName: true, phone: true },
  },
  dentist: { select: { id: true, displayName: true, color: true } },
  service: {
    select: { id: true, name: true, durationMinutes: true, icon: true },
  },
} satisfies Prisma.AppointmentInclude;

type AppointmentRow = Prisma.AppointmentGetPayload<{ include: typeof include }>;

const SLOT_TAKEN = 'This time is no longer free for this dentist';

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsQueue,
    private readonly stock: StockUseService,
  ) {}

  private actor(auth: ClinicScope) {
    return {
      organizationId: auth.organizationId,
      actorType: auth.userId ? ('USER' as const) : (auth.actor ?? 'SYSTEM'),
      actorUserId: auth.userId ?? null,
      entityType: 'Appointment' as const,
    };
  }

  async list(
    auth: ClinicScope,
    query: AppointmentListQuery,
  ): Promise<AppointmentDto[]> {
    const rows = await this.prisma.appointment.findMany({
      where: {
        organizationId: auth.organizationId,
        startsAt: { lt: query.to },
        endsAt: { gt: query.from },
        dentistId: query.dentistId,
        patientId: query.patientId,
        ...(query.includeCancelled ? {} : { status: { not: 'CANCELLED' } }),
      },
      include,
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: 2000,
    });
    return rows.map(toDto);
  }

  /** Who changed what, and which messages went out. */
  async history(auth: ClinicScope, id: string): Promise<AppointmentHistoryDto> {
    const appt = await this.find(auth, id);
    const [changes, notifications] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: {
          organizationId: auth.organizationId,
          entityType: 'Appointment',
          entityId: appt.id,
        },
        include: { actorUser: { select: { name: true } } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.notification.findMany({
        where: { organizationId: auth.organizationId, appointmentId: appt.id },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    ]);
    return {
      changes: changes.map((c) => ({
        id: c.id,
        action: c.action as AppointmentHistoryDto['changes'][number]['action'],
        actorType: c.actorType,
        actorName: c.actorUser?.name ?? null,
        before: (c.before as Record<string, unknown> | null) ?? null,
        after: (c.after as Record<string, unknown> | null) ?? null,
        createdAt: c.createdAt.toISOString(),
      })),
      notifications: notifications.map((n) => ({
        id: n.id,
        kind: n.kind,
        channel: n.channel,
        status: n.status,
        recipient: n.recipient,
        detail: n.detail,
        createdAt: (n.sentAt ?? n.createdAt).toISOString(),
      })),
    };
  }

  async get(auth: ClinicScope, id: string): Promise<AppointmentDto> {
    return toDto(await this.find(auth, id));
  }

  async freeSlots(
    auth: ClinicScope,
    query: FreeSlotsQuery,
  ): Promise<FreeSlotDto[]> {
    const [org, service] = await Promise.all([
      this.org(auth),
      this.activeService(auth, query.serviceId),
    ]);
    const dentists = await this.prisma.dentist.findMany({
      where: {
        organizationId: auth.organizationId,
        active: true,
        ...(query.dentistId ? { id: query.dentistId } : {}),
      },
      include: { availabilities: true },
      orderBy: { displayName: 'asc' },
    });
    if (query.dentistId && dentists.length === 0) {
      throw new NotFoundException('Dentist not found');
    }

    // Busy ranges of that local day (with a day of margin for time zones).
    const dayStart = new Date(`${query.date}T00:00:00.000Z`);
    const from = new Date(dayStart.getTime() - 86_400_000);
    const to = new Date(dayStart.getTime() + 2 * 86_400_000);
    const appointments = await this.prisma.appointment.findMany({
      where: {
        organizationId: auth.organizationId,
        dentistId: { in: dentists.map((d) => d.id) },
        status: { not: 'CANCELLED' },
        startsAt: { lt: to },
        endsAt: { gt: from },
      },
      select: {
        dentistId: true,
        startsAt: true,
        endsAt: true,
        bufferMinutes: true,
      },
    });

    const now = new Date();
    return dentists.flatMap((dentist) =>
      computeFreeSlots({
        date: query.date,
        timeZone: org.timezone,
        durationMinutes: service.durationMinutes,
        bufferMinutes: service.bufferMinutes,
        hours: dentist.availabilities,
        busy: appointments
          .filter((a) => a.dentistId === dentist.id)
          .map((a) => ({
            start: a.startsAt,
            end: new Date(a.endsAt.getTime() + a.bufferMinutes * 60_000),
          })),
        notBefore: now,
      }).map((slot) => ({
        dentistId: dentist.id,
        startsAt: slot.start.toISOString(),
        endsAt: slot.end.toISOString(),
      })),
    );
  }

  async create(
    auth: ClinicScope,
    input: CreateAppointmentValues,
    extra: {
      source?: 'STAFF' | 'ONLINE';
      manageToken?: string;
      whatsappPhone?: string | null;
      /** The request (CRM) it is booked from. */
      leadId?: string;
    } = {},
  ): Promise<AppointmentDto> {
    const [org, service] = await Promise.all([
      this.org(auth),
      this.activeService(auth, input.serviceId),
    ]);
    await this.activePatient(auth, input.patientId);
    if (input.followUpTaskId) {
      await this.openFollowUp(auth, input.followUpTaskId, input.patientId);
    }
    const dentist = await this.activeDentist(auth, input.dentistId);

    const endsAt = new Date(
      input.startsAt.getTime() + service.durationMinutes * 60_000,
    );
    this.assertWorkingHours(
      input.startsAt,
      endsAt,
      org.timezone,
      dentist.availabilities,
    );

    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.appointment.create({
          data: {
            organizationId: auth.organizationId,
            patientId: input.patientId,
            dentistId: input.dentistId,
            serviceId: input.serviceId,
            startsAt: input.startsAt,
            endsAt,
            bufferMinutes: service.bufferMinutes,
            price: service.price,
            notes: input.notes || null,
            createdById: auth.userId ?? null,
            source: extra.source ?? 'STAFF',
            manageTokenHash: extra.manageToken
              ? hashManageToken(extra.manageToken)
              : null,
            whatsappPhone: extra.whatsappPhone ?? null,
          },
          include,
        });
        if (input.followUpTaskId) {
          // Conditional update: two people booking the same task can't both win.
          const { count } = await tx.followUpTask.updateMany({
            where: {
              id: input.followUpTaskId,
              organizationId: auth.organizationId,
              status: { in: OPEN_FOLLOW_UP_STATUSES },
            },
            data: { status: 'BOOKED', appointmentId: created.id },
          });
          if (count === 0) {
            throw new ConflictException(
              'This follow-up was already booked or closed',
            );
          }
        }
        await bookRequest(tx, created, extra.leadId);
        await this.audit.record(
          {
            ...this.actor(auth),
            entityId: created.id,
            action: 'created',
            after: snapshot(created),
          },
          tx,
        );
        return created;
      });
      await this.notifications.booked(row, extra.manageToken);
      return toDto(row);
    } catch (error) {
      throw mapDoubleBooking(error);
    }
  }

  /** Moves an open appointment to a new time and, optionally, dentist. */
  async move(
    auth: ClinicScope,
    id: string,
    input: MoveAppointmentValues,
  ): Promise<AppointmentDto> {
    const current = await this.find(auth, id);
    if (!OPEN_STATUSES.includes(current.status)) {
      throw new ConflictException(
        `A ${current.status} appointment cannot be moved`,
      );
    }
    const org = await this.org(auth);
    const dentist = await this.activeDentist(
      auth,
      input.dentistId ?? current.dentistId,
    );
    const duration = current.endsAt.getTime() - current.startsAt.getTime();
    const endsAt = new Date(input.startsAt.getTime() + duration);
    this.assertWorkingHours(
      input.startsAt,
      endsAt,
      org.timezone,
      dentist.availabilities,
    );

    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.appointment.update({
          where: { id: current.id },
          data: { startsAt: input.startsAt, endsAt, dentistId: dentist.id },
          include,
        });
        await this.audit.record(
          {
            ...this.actor(auth),
            entityId: current.id,
            action: 'moved',
            before: snapshot(current),
            after: snapshot(updated),
          },
          tx,
        );
        return updated;
      });
      if (row.startsAt.getTime() !== current.startsAt.getTime()) {
        await this.notifications.moved(row, current.startsAt);
      }
      return toDto(row);
    } catch (error) {
      throw mapDoubleBooking(error);
    }
  }

  async cancel(
    auth: ClinicScope,
    id: string,
    input: CancelAppointmentInput,
  ): Promise<AppointmentDto> {
    const current = await this.find(auth, id);
    if (!OPEN_STATUSES.includes(current.status)) {
      throw new ConflictException(
        `A ${current.status} appointment cannot be cancelled`,
      );
    }
    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.appointment.update({
        where: { id: current.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancellationReason: input.reason || null,
        },
        include,
      });
      await reopenFollowUp(tx, current.id);
      await reopenRequest(tx, current.id);
      await this.audit.record(
        {
          ...this.actor(auth),
          entityId: current.id,
          action: 'cancelled',
          before: snapshot(current),
          after: { ...snapshot(updated), reason: input.reason || null },
        },
        tx,
      );
      return updated;
    });
    await this.notifications.cancelled(row);
    return toDto(row);
  }

  async setStatus(
    auth: ClinicScope,
    id: string,
    input: UpdateAppointmentStatusInput,
  ): Promise<AppointmentDto> {
    const current = await this.find(auth, id);
    if (!STATUS_TRANSITIONS[current.status].includes(input.status)) {
      throw new ConflictException(
        `Cannot go from ${current.status} to ${input.status}`,
      );
    }
    const row = await this.prisma.$transaction(async (tx) => {
      // Conditional update: a visit completed twice at once uses its products once.
      const { count } = await tx.appointment.updateMany({
        where: { id: current.id, status: current.status },
        data: { status: input.status },
      });
      if (count === 0) {
        throw new ConflictException('This appointment has just been changed');
      }
      const updated = await tx.appointment.findUniqueOrThrow({
        where: { id: current.id },
        include,
      });
      if (input.status === 'COMPLETED') {
        await tx.followUpTask.updateMany({
          where: { appointmentId: current.id, status: 'BOOKED' },
          data: { status: 'COMPLETED' },
        });
        await winRequest(tx, current.id);
        await this.stock.useForVisit(tx, updated, auth.userId ?? null);
      } else if (input.status === 'NO_SHOW') {
        await reopenFollowUp(tx, current.id);
        await reopenRequest(tx, current.id);
      }
      await this.audit.record(
        {
          ...this.actor(auth),
          entityId: current.id,
          action: 'status_changed',
          before: snapshot(current),
          after: snapshot(updated),
        },
        tx,
      );
      return updated;
    });
    return toDto(row);
  }

  // ---------- helpers, all scoped to the logged-in clinic ----------

  private async find(auth: ClinicScope, id: string): Promise<AppointmentRow> {
    const row = await this.prisma.appointment.findFirst({
      where: { id, organizationId: auth.organizationId },
      include,
    });
    if (!row) throw new NotFoundException('Appointment not found');
    return row;
  }

  private org(auth: ClinicScope) {
    return this.prisma.organization.findUniqueOrThrow({
      where: { id: auth.organizationId },
      select: { timezone: true },
    });
  }

  private async activeService(auth: ClinicScope, id: string) {
    const service = await this.prisma.service.findFirst({
      where: { id, organizationId: auth.organizationId, active: true },
    });
    if (!service) throw new BadRequestException('Unknown or archived service');
    return service;
  }

  private async activeDentist(auth: ClinicScope, id: string) {
    const dentist = await this.prisma.dentist.findFirst({
      where: { id, organizationId: auth.organizationId, active: true },
      include: { availabilities: true },
    });
    if (!dentist) throw new BadRequestException('Unknown or archived dentist');
    return dentist;
  }

  private async activePatient(auth: ClinicScope, id: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id, organizationId: auth.organizationId, archivedAt: null },
    });
    if (!patient) throw new BadRequestException('Unknown or archived patient');
    return patient;
  }

  private async openFollowUp(auth: ClinicScope, id: string, patientId: string) {
    const task = await this.prisma.followUpTask.findFirst({
      where: { id, organizationId: auth.organizationId },
    });
    if (!task) throw new BadRequestException('Unknown follow-up');
    if (task.patientId !== patientId) {
      throw new BadRequestException('This follow-up is for another patient');
    }
    if (!OPEN_FOLLOW_UP_STATUSES.includes(task.status)) {
      throw new ConflictException(
        'This follow-up was already booked or closed',
      );
    }
  }

  private assertWorkingHours(
    startsAt: Date,
    endsAt: Date,
    timeZone: string,
    hours: { weekday: number; startMinute: number; endMinute: number }[],
  ): void {
    const date = zonedDate(startsAt, timeZone);
    if (!withinWorkingHours(startsAt, endsAt, date, timeZone, hours)) {
      throw new UnprocessableEntityException(
        "This time is outside the dentist's working hours",
      );
    }
  }
}

/** A cancelled or missed visit puts its follow-up back in reception's list. */
async function reopenFollowUp(
  tx: Prisma.TransactionClient,
  appointmentId: string,
): Promise<void> {
  await tx.followUpTask.updateMany({
    where: { appointmentId, status: 'BOOKED' },
    data: { status: 'PENDING', appointmentId: null },
  });
}

/** The exclusion constraint (SQLSTATE 23P01) means the slot was taken. */
function mapDoubleBooking(error: unknown): unknown {
  if (isExclusionViolation(error)) return new ConflictException(SLOT_TAKEN);
  return error;
}

function isExclusionViolation(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const text = JSON.stringify({
    message: error.message,
    meta: (error as Prisma.PrismaClientKnownRequestError).meta,
  });
  return (
    text.includes('23P01') || text.includes('Appointment_no_double_booking')
  );
}

function toDto(row: AppointmentRow): AppointmentDto {
  return {
    id: row.id,
    status: row.status,
    source: row.source,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    bufferMinutes: row.bufferMinutes,
    notes: row.notes,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    cancellationReason: row.cancellationReason,
    whatsappPhone: row.whatsappPhone,
    patient: row.patient,
    dentist: row.dentist,
    service: row.service,
    createdAt: row.createdAt.toISOString(),
  };
}
