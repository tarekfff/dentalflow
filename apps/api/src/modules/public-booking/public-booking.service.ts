import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ONLINE_CHANGE_CUTOFF_HOURS,
  OPEN_STATUSES,
  zonedDate,
  type BookingWhatsappValues,
  type FreeSlotDto,
  type FreeSlotsQuery,
  type PublicBookingCreatedDto,
  type PublicBookingDto,
  type PublicBookingValues,
  type PublicClinicDto,
  type RescheduleBookingValues,
} from '@dentalflow/validation';
import { includes } from '../../common/plan/clinic-plan';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  AppointmentsService,
  hashManageToken,
} from '../appointments/appointments.service';

/**
 * The public booking page. No login: the clinic comes from the URL slug,
 * and a booking is managed with the secret token from its confirmation.
 */
@Injectable()
export class PublicBookingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly appointments: AppointmentsService,
  ) {}

  async clinic(slug: string): Promise<PublicClinicDto> {
    const org = await this.org(slug);
    const [services, dentists] = await Promise.all([
      this.prisma.service.findMany({
        where: { organizationId: org.id, active: true },
        select: { id: true, name: true, durationMinutes: true, icon: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.dentist.findMany({
        where: {
          organizationId: org.id,
          active: true,
          availabilities: { some: {} },
        },
        select: { id: true, displayName: true, color: true },
        orderBy: { displayName: 'asc' },
      }),
    ]);
    return {
      bookingOpen: includes(org, 'ONLINE_BOOKING'),
      name: org.name,
      slug: org.slug,
      timezone: org.timezone,
      whatsapp: sendsWhatsapp(org),
      services,
      dentists,
    };
  }

  async freeSlots(slug: string, query: FreeSlotsQuery): Promise<FreeSlotDto[]> {
    const org = await this.org(slug);
    return this.appointments.freeSlots({ organizationId: org.id }, query);
  }

  async book(
    slug: string,
    input: PublicBookingValues,
  ): Promise<PublicBookingCreatedDto> {
    const org = await this.org(slug);
    if (!includes(org, 'ONLINE_BOOKING')) {
      throw new ForbiddenException('This clinic does not take online bookings');
    }
    const scope = { organizationId: org.id, actor: 'PATIENT' as const };

    // Only offered slots can be booked online (working hours, not past).
    const date = zonedDate(input.startsAt, org.timezone);
    const slots = await this.appointments.freeSlots(scope, {
      serviceId: input.serviceId,
      dentistId: input.dentistId,
      date,
    });
    if (!slots.some((s) => s.startsAt === input.startsAt.toISOString())) {
      throw new ConflictException(
        'This time is no longer free for this dentist',
      );
    }

    const patientId = await this.findOrCreatePatient(org.id, input);
    const manageToken = randomBytes(24).toString('base64url');
    const created = await this.appointments.create(
      scope,
      {
        patientId,
        dentistId: input.dentistId,
        serviceId: input.serviceId,
        startsAt: input.startsAt,
      },
      {
        source: 'ONLINE',
        manageToken,
        whatsappPhone: input.whatsappPhone,
      },
    );
    return { booking: await this.get(manageToken, created.id), manageToken };
  }

  async get(token: string, expectedId?: string): Promise<PublicBookingDto> {
    const row = await this.findByToken(token);
    if (expectedId && row.id !== expectedId) throw new NotFoundException();
    return toDto(row);
  }

  async cancel(token: string): Promise<PublicBookingDto> {
    const row = await this.findChangeable(token);
    await this.appointments.cancel(
      { organizationId: row.organizationId, actor: 'PATIENT' },
      row.id,
      { reason: 'Annulé par le patient (en ligne)' },
    );
    return this.get(token);
  }

  async reschedule(
    token: string,
    input: RescheduleBookingValues,
  ): Promise<PublicBookingDto> {
    const row = await this.findChangeable(token);
    const scope = {
      organizationId: row.organizationId,
      actor: 'PATIENT' as const,
    };
    const date = zonedDate(input.startsAt, row.organization.timezone);
    const slots = await this.appointments.freeSlots(scope, {
      serviceId: row.serviceId,
      dentistId: row.dentistId,
      date,
    });
    if (!slots.some((s) => s.startsAt === input.startsAt.toISOString())) {
      throw new ConflictException(
        'This time is no longer free for this dentist',
      );
    }
    await this.appointments.move(scope, row.id, { startsAt: input.startsAt });
    return this.get(token);
  }

  /** Allowed until the visit is over, so the patient can always say no. */
  async setWhatsapp(
    token: string,
    input: BookingWhatsappValues,
  ): Promise<PublicBookingDto> {
    const row = await this.findByToken(token);
    if (!OPEN_STATUSES.includes(row.status)) {
      throw new BadRequestException(
        'This booking can no longer be changed online',
      );
    }
    await this.prisma.appointment.update({
      where: { id: row.id, organizationId: row.organizationId },
      data: { whatsappPhone: input.whatsappPhone },
    });
    return this.get(token);
  }

  // ---------- helpers ----------

  private async org(slug: string) {
    const org = await this.prisma.organization.findUnique({
      where: { slug },
      include: { plan: true, whatsapp: { select: { linkedAt: true } } },
    });
    if (!org) throw new NotFoundException('Clinic not found');
    return org;
  }

  /** The same phone number in the same clinic is the same patient. */
  private async findOrCreatePatient(
    organizationId: string,
    input: PublicBookingValues,
  ): Promise<string> {
    const existing = await this.prisma.patient.findFirst({
      where: { organizationId, phone: input.phone },
      orderBy: { createdAt: 'asc' },
    });
    if (existing) {
      if (existing.archivedAt) {
        await this.prisma.patient.update({
          where: { id: existing.id },
          data: { archivedAt: null },
        });
      }
      // Fill a missing email, never overwrite what the clinic recorded.
      if (!existing.email && input.email) {
        await this.prisma.patient.update({
          where: { id: existing.id },
          data: { email: input.email },
        });
      }
      return existing.id;
    }
    const patient = await this.prisma.patient.create({
      data: {
        organizationId,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
        email: input.email ?? null,
        preferredChannel: input.preferredChannel,
      },
    });
    return patient.id;
  }

  /** Looks a booking up by its manage token (only the hash is stored). */
  async findByToken(token: string) {
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(token))
      throw new NotFoundException('Booking not found');
    const row = await this.prisma.appointment.findUnique({
      where: { manageTokenHash: hashManageToken(token) },
      include: {
        organization: {
          select: {
            name: true,
            slug: true,
            timezone: true,
            planId: true,
            planStatus: true,
            planEndsAt: true,
            plan: true,
            whatsapp: { select: { linkedAt: true } },
          },
        },
        service: {
          select: { id: true, name: true, durationMinutes: true, icon: true },
        },
        dentist: { select: { id: true, displayName: true } },
        patient: { select: { firstName: true } },
      },
    });
    if (!row) throw new NotFoundException('Booking not found');
    return row;
  }

  private async findChangeable(token: string) {
    const row = await this.findByToken(token);
    if (!canChange(row)) {
      throw new BadRequestException(
        'This booking can no longer be changed online',
      );
    }
    return row;
  }
}

type BookingRow = Awaited<ReturnType<PublicBookingService['findByToken']>>;

function sendsWhatsapp(
  org: Parameters<typeof includes>[0] & {
    whatsapp: { linkedAt: Date | null } | null;
  },
): boolean {
  return Boolean(org.whatsapp?.linkedAt) && includes(org, 'WHATSAPP');
}

function canChange(row: Pick<BookingRow, 'status' | 'startsAt'>): boolean {
  const cutoff = Date.now() + ONLINE_CHANGE_CUTOFF_HOURS * 3_600_000;
  return OPEN_STATUSES.includes(row.status) && row.startsAt.getTime() > cutoff;
}

function toDto(row: BookingRow): PublicBookingDto {
  return {
    clinic: {
      name: row.organization.name,
      slug: row.organization.slug,
      timezone: row.organization.timezone,
      whatsapp: sendsWhatsapp(row.organization),
    },
    service: row.service,
    dentist: row.dentist,
    patientFirstName: row.patient.firstName,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    status: row.status,
    whatsappPhone: row.whatsappPhone,
    canChange: canChange(row),
  };
}
