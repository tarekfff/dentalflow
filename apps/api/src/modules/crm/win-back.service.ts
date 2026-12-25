import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@dentalflow/database';
import {
  OPEN_FOLLOW_UP_STATUSES,
  WIN_BACK_PAUSE_DAYS,
  WIN_BACK_SEGMENTS,
  zonedDate,
  type CreateInteractionValues,
  type WinBackDto,
  type WinBackFollowUpsInput,
  type WinBackQuery,
  type WinBackSegment,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { PrismaService } from '../../infrastructure/database/prisma.service';

const DAY_MS = 86_400_000;
const PAGE_SIZE = 25;

interface Row {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  visits: number;
  startsAt: Date;
  serviceId: string;
  serviceName: string;
  serviceIcon: string | null;
}

/** Patients who should have a next visit and have none. */
@Injectable()
export class WinBackService {
  constructor(private readonly prisma: PrismaService) {}

  async list(auth: AuthUser, query: WinBackQuery): Promise<WinBackDto> {
    const people = this.people(auth.organizationId, query.months);
    const groups = await this.prisma.$queryRaw<
      { segment: WinBackSegment; paused: boolean; n: number }[]
    >`${people} SELECT "segment", "paused", count(*)::int AS "n" FROM people GROUP BY 1, 2`;

    const count = (segment: WinBackSegment) =>
      groups.find((g) => g.segment === segment && !g.paused)?.n ?? 0;
    const counts = {
      MISSED: count('MISSED'),
      CANCELLED: count('CANCELLED'),
      INACTIVE: count('INACTIVE'),
    };
    const segment =
      query.segment ?? WIN_BACK_SEGMENTS.find((s) => counts[s] > 0) ?? 'MISSED';

    // The most faithful patients first among the lost ones, the latest first elsewhere.
    const order =
      segment === 'INACTIVE'
        ? Prisma.sql`"visits" DESC, "startsAt" DESC, "id"`
        : Prisma.sql`"startsAt" DESC, "id"`;
    const rows = await this.prisma.$queryRaw<Row[]>`
      ${people}
      SELECT people.*, s."name" AS "serviceName", s."icon" AS "serviceIcon"
      FROM people JOIN "Service" s ON s."id" = people."serviceId"
      WHERE "segment" = ${segment} AND NOT "paused"
      ORDER BY ${order}
      LIMIT ${PAGE_SIZE} OFFSET ${(query.page - 1) * PAGE_SIZE}`;

    return {
      segment,
      counts,
      items: rows.map((r) => ({
        id: r.id,
        firstName: r.firstName,
        lastName: r.lastName,
        phone: r.phone,
        visits: r.visits,
        lastVisit: {
          startsAt: r.startsAt.toISOString(),
          service: {
            id: r.serviceId,
            name: r.serviceName,
            icon: r.serviceIcon,
          },
        },
      })),
      paused: groups.filter((g) => g.paused).reduce((sum, g) => sum + g.n, 0),
      total: counts[segment],
      page: query.page,
      pageSize: PAGE_SIZE,
    };
  }

  async count(auth: AuthUser): Promise<number> {
    const [row] = await this.prisma.$queryRaw<{ n: number }[]>`
      ${this.people(auth.organizationId, 6)}
      SELECT count(*)::int AS "n" FROM people WHERE NOT "paused"`;
    return row.n;
  }

  /** Puts patients on reception's call list, due today. Those already on it stay as they are. */
  async createFollowUps(
    auth: AuthUser,
    input: WinBackFollowUpsInput,
  ): Promise<{ created: number }> {
    const { organizationId, userId } = auth;
    const [org, patients] = await Promise.all([
      this.prisma.organization.findUniqueOrThrow({
        where: { id: organizationId },
        select: { timezone: true },
      }),
      this.prisma.patient.findMany({
        where: {
          id: { in: input.patientIds },
          organizationId,
          archivedAt: null,
          recallOptOut: false,
          followUpTasks: { none: { status: { in: OPEN_FOLLOW_UP_STATUSES } } },
        },
        select: { id: true },
      }),
    ]);
    if (patients.length === 0) {
      throw new ConflictException(
        'These patients are already on the call list',
      );
    }
    const today = zonedDate(new Date(), org.timezone);
    const { count } = await this.prisma.followUpTask.createMany({
      data: patients.map((p) => ({
        organizationId,
        patientId: p.id,
        reason: input.reason,
        dueFrom: new Date(`${today}T00:00:00.000Z`),
        createdById: userId,
        winBack: true,
      })),
    });
    return { created: count };
  }

  /** A call, a message or a note about a patient. */
  async log(
    auth: AuthUser,
    patientId: string,
    input: CreateInteractionValues,
  ): Promise<void> {
    const { organizationId, userId } = auth;
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, organizationId },
    });
    if (!patient) throw new NotFoundException('Patient not found');
    await this.prisma.interaction.create({
      data: {
        organizationId,
        patientId,
        kind: input.kind,
        note: input.note ?? null,
        createdById: userId,
      },
    });
  }

  /**
   * `WITH people AS (...)`: active patients without a coming visit or an open follow-up,
   * by what happened last. A cancellation counts from the day it was made.
   */
  private people(organizationId: string, months: number): Prisma.Sql {
    const now = new Date();
    const inactiveSince = new Date(now);
    inactiveSince.setUTCMonth(inactiveSince.getUTCMonth() - months);
    const pausedSince = new Date(now.getTime() - WIN_BACK_PAUSE_DAYS * DAY_MS);
    // A visit of today that nobody closed yet is not over.
    const yesterday = new Date(now.getTime() - DAY_MS);
    return Prisma.sql`
      WITH last_visit AS (
        SELECT DISTINCT ON ("patientId") "patientId", "status", "startsAt", "serviceId",
          coalesce("cancelledAt", "startsAt") AS "at"
        FROM "Appointment"
        WHERE "organizationId" = ${organizationId}::uuid
          AND "status" IN ('COMPLETED', 'CANCELLED', 'NO_SHOW')
        ORDER BY "patientId", "at" DESC
      ), done AS (
        SELECT "patientId", count(*)::int AS "visits"
        FROM "Appointment"
        WHERE "organizationId" = ${organizationId}::uuid AND "status" = 'COMPLETED'
        GROUP BY "patientId"
      ), people AS (
        SELECT p."id", p."firstName", p."lastName", p."phone",
          coalesce(d."visits", 0) AS "visits", l."startsAt", l."serviceId",
          CASE
            WHEN l."at" < ${inactiveSince} THEN 'INACTIVE'
            WHEN l."status" = 'NO_SHOW' THEN 'MISSED'
            ELSE 'CANCELLED'
          END AS "segment",
          EXISTS (
            SELECT 1 FROM "Interaction" i
            WHERE i."patientId" = p."id" AND i."kind" IN ('CALL', 'WHATSAPP')
              AND i."createdAt" >= ${pausedSince}
          ) AS "paused"
        FROM "Patient" p
        JOIN last_visit l ON l."patientId" = p."id"
        LEFT JOIN done d ON d."patientId" = p."id"
        WHERE p."organizationId" = ${organizationId}::uuid
          AND p."archivedAt" IS NULL AND NOT p."recallOptOut"
          AND (l."status" <> 'COMPLETED' OR l."at" < ${inactiveSince})
          AND NOT EXISTS (
            SELECT 1 FROM "Appointment" a
            WHERE a."patientId" = p."id" AND a."startsAt" >= ${yesterday}
              AND a."status" IN ('PENDING', 'CONFIRMED', 'ARRIVED', 'IN_TREATMENT')
          )
          AND NOT EXISTS (
            SELECT 1 FROM "FollowUpTask" f
            WHERE f."patientId" = p."id"
              AND f."status" IN ('PENDING', 'CONTACTED', 'UNREACHABLE', 'POSTPONED')
          )
      )`;
  }
}
