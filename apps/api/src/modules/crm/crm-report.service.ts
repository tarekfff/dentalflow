import { Injectable } from '@nestjs/common';
import {
  addDays,
  LEAD_SOURCES,
  LOST_REASONS,
  OPEN_LEAD_STAGES,
  zonedDate,
  zonedTimeToUtc,
  type CrmReportDto,
  type CrmSummaryDto,
  type LeadStage,
  type ReportPeriod,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { reportRange } from '../reports/report-period';
import { WinBackService } from './win-back.service';

@Injectable()
export class CrmReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly winBack: WinBackService,
  ) {}

  async summary(auth: AuthUser): Promise<CrmSummaryDto> {
    const { today } = await this.clock(auth);
    const [toAnswer, winBack] = await Promise.all([
      this.prisma.lead.count({
        where: {
          organizationId: auth.organizationId,
          OR: [
            { stage: 'NEW', nextActionOn: null },
            {
              stage: { in: OPEN_LEAD_STAGES },
              nextActionOn: { lte: new Date(`${today}T00:00:00.000Z`) },
            },
          ],
        },
      }),
      this.winBack.count(auth),
    ]);
    return { toAnswer, winBack };
  }

  /** What became of the requests received in the period, and of the patients called back in it. */
  async report(auth: AuthUser, period: ReportPeriod): Promise<CrmReportDto> {
    const { organizationId } = auth;
    const { today, timeZone } = await this.clock(auth);
    const { from, to } = reportRange(period, today).current;
    const since = zonedTimeToUtc(from, 0, timeZone);
    const [leads, [winBack]] = await Promise.all([
      this.prisma.lead.findMany({
        where: { organizationId, createdAt: { gte: since } },
        select: {
          stage: true,
          source: true,
          lostReason: true,
          service: { select: { price: true } },
          appointment: { select: { price: true } },
        },
      }),
      this.prisma.$queryRaw<{ called: number; returned: number }[]>`
        WITH reached AS (
          SELECT "patientId", min("createdAt") AS "at" FROM (
            SELECT "patientId", "createdAt" FROM "FollowUpTask"
            WHERE "organizationId" = ${organizationId}::uuid AND "winBack" AND "createdAt" >= ${since}
            UNION ALL
            SELECT "patientId", "createdAt" FROM "Interaction"
            WHERE "organizationId" = ${organizationId}::uuid AND "createdAt" >= ${since}
              AND "patientId" IS NOT NULL AND "kind" IN ('CALL', 'WHATSAPP')
          ) contacts GROUP BY "patientId"
        )
        SELECT count(*)::int AS "called",
          (count(*) FILTER (WHERE EXISTS (
            SELECT 1 FROM "Appointment" a
            WHERE a."patientId" = reached."patientId" AND a."createdAt" >= reached."at"
              AND a."status" NOT IN ('CANCELLED', 'NO_SHOW')
          )))::int AS "returned"
        FROM reached`,
    ]);

    const stages: Record<LeadStage, number> = {
      NEW: 0,
      CONTACTED: 0,
      BOOKED: 0,
      WON: 0,
      LOST: 0,
    };
    for (const lead of leads) stages[lead.stage] += 1;
    const won = leads.filter((l) => l.stage === 'WON');
    return {
      period,
      from,
      to: addDays(to, -1),
      stages,
      sources: LEAD_SOURCES.map((source) => ({
        source,
        leads: leads.filter((l) => l.source === source).length,
        won: won.filter((l) => l.source === source).length,
      }))
        .filter((s) => s.leads > 0)
        .sort((a, b) => b.leads - a.leads),
      lostReasons: LOST_REASONS.map((reason) => ({
        reason,
        leads: leads.filter((l) => l.lostReason === reason).length,
      }))
        .filter((r) => r.leads > 0)
        .sort((a, b) => b.leads - a.leads),
      wonValue:
        auth.role === 'OWNER'
          ? won.reduce(
              (sum, l) => sum + (l.appointment?.price ?? l.service?.price ?? 0),
              0,
            )
          : null,
      winBack,
    };
  }

  private async clock({ organizationId }: AuthUser) {
    const { timezone } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { timezone: true },
    });
    return { timeZone: timezone, today: zonedDate(new Date(), timezone) };
  }
}
