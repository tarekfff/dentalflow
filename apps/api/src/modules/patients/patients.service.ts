import { Injectable, NotFoundException } from '@nestjs/common';
import type { Patient, Prisma } from '@dentalflow/database';
import type {
  PatientDto,
  PatientListDto,
  PatientListQuery,
  PatientValues,
  TimelineEntryDto,
  UpdatePatientValues,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { patientTimeline } from './patient-timeline';

@Injectable()
export class PatientsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(auth: AuthUser, query: PatientListQuery): Promise<PatientListDto> {
    const where: Prisma.PatientWhereInput = {
      organizationId: auth.organizationId,
      archivedAt: query.archived ? { not: null } : null,
      AND: searchFilters(query.q),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.patient.findMany({
        where,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.patient.count({ where }),
    ]);
    return {
      items: items.map(toDto),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async get(auth: AuthUser, id: string): Promise<PatientDto> {
    return toDto(await this.find(auth, id));
  }

  async timeline(auth: AuthUser, id: string): Promise<TimelineEntryDto[]> {
    return patientTimeline(this.prisma, auth, (await this.find(auth, id)).id);
  }

  async create(auth: AuthUser, input: PatientValues): Promise<PatientDto> {
    const patient = await this.prisma.patient.create({
      data: {
        ...input,
        dateOfBirth: toDate(input.dateOfBirth),
        organizationId: auth.organizationId,
      },
    });
    return toDto(patient);
  }

  async update(
    auth: AuthUser,
    id: string,
    input: UpdatePatientValues,
  ): Promise<PatientDto> {
    const current = await this.find(auth, id);
    const { archived, dateOfBirth, ...rest } = input;
    const patient = await this.prisma.patient.update({
      where: { id: current.id },
      data: {
        ...rest,
        ...(dateOfBirth !== undefined
          ? { dateOfBirth: toDate(dateOfBirth) }
          : {}),
        ...(archived !== undefined
          ? { archivedAt: archived ? (current.archivedAt ?? new Date()) : null }
          : {}),
      },
    });
    return toDto(patient);
  }

  /** Scoped by clinic: another clinic's patient is "not found". */
  private async find(auth: AuthUser, id: string): Promise<Patient> {
    const patient = await this.prisma.patient.findFirst({
      where: { id, organizationId: auth.organizationId },
    });
    if (!patient) throw new NotFoundException('Patient not found');
    return patient;
  }
}

/**
 * A query that looks like a phone number ("0555 12 34") searches phones;
 * otherwise every word must match a first name, last name or email.
 */
function searchFilters(q: string | undefined): Prisma.PatientWhereInput[] {
  if (!q) return [];
  const digits = q.replace(/\D/g, '');
  if (/^[\d\s+().-]+$/.test(q) && digits.length >= 3) {
    // Phones are stored as "+213555..."; match on the national part.
    const national = digits.replace(/^(00213|213|0)/, '');
    return [{ phone: { contains: national } }];
  }
  return q
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5)
    .map((word) => ({
      OR: [
        { firstName: { contains: word, mode: 'insensitive' } },
        { lastName: { contains: word, mode: 'insensitive' } },
        { email: { contains: word, mode: 'insensitive' } },
      ],
    }));
}

function toDate(value: string | null | undefined): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

function toDto(patient: Patient): PatientDto {
  return {
    id: patient.id,
    firstName: patient.firstName,
    lastName: patient.lastName,
    phone: patient.phone,
    email: patient.email,
    dateOfBirth: patient.dateOfBirth?.toISOString().slice(0, 10) ?? null,
    preferredChannel: patient.preferredChannel,
    notes: patient.notes,
    recallOptOut: patient.recallOptOut,
    archived: patient.archivedAt !== null,
    createdAt: patient.createdAt.toISOString(),
  };
}
