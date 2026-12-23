import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@dentalflow/database';
import type {
  AdminClinicDto,
  AdminClinicsDto,
  AdminClinicsFilter,
  AdminClinicsQuery,
  AdminOfferDto,
  UpdateOfferInput,
  UpdatePlanInput,
  UpdateSubscriptionInput,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { planState } from '../../common/plan/clinic-plan';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { toPlanDto } from './plans.service';

const PAGE_SIZE = 25;

const clinicInclude = {
  memberships: {
    where: { role: 'OWNER' },
    orderBy: { createdAt: 'asc' },
    take: 1,
    include: { user: { select: { name: true, email: true } } },
  },
  _count: {
    select: {
      dentists: { where: { active: true } },
      memberships: { where: { role: 'RECEPTIONIST' } },
      patients: true,
    },
  },
} satisfies Prisma.OrganizationInclude;

type ClinicRow = Prisma.OrganizationGetPayload<{
  include: typeof clinicInclude;
}>;

/** DentalFlow's own administration: the only code that reads every clinic. */
@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async clinics(query: AdminClinicsQuery): Promise<AdminClinicsDto> {
    const search: Prisma.OrganizationWhereInput = query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: 'insensitive' } },
            {
              memberships: {
                some: {
                  role: 'OWNER',
                  user: { email: { contains: query.q, mode: 'insensitive' } },
                },
              },
            },
          ],
        }
      : {};
    const filters = clinicFilters();
    const where = { AND: [search, filters[query.filter]] };
    const count = (filter: AdminClinicsFilter) =>
      this.prisma.organization.count({ where: filters[filter] });

    const [rows, total, all, requests, trial, active, expired] =
      await Promise.all([
        this.prisma.organization.findMany({
          where,
          include: clinicInclude,
          orderBy: [
            { requestedAt: { sort: 'asc', nulls: 'last' } },
            { createdAt: 'desc' },
          ],
          skip: (query.page - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
        }),
        this.prisma.organization.count({ where }),
        count('all'),
        count('requests'),
        count('trial'),
        count('active'),
        count('expired'),
      ]);
    return {
      items: rows.map(toClinicDto),
      total,
      pageSize: PAGE_SIZE,
      counts: { all, requests, trial, active, expired },
    };
  }

  /** Sets a clinic's plan. This also answers the plan it asked for. */
  async updateSubscription(
    auth: AuthUser,
    id: string,
    input: UpdateSubscriptionInput,
  ): Promise<AdminClinicDto> {
    const before = await this.prisma.organization.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Clinic not found');
    const plan = await this.prisma.plan.findUnique({
      where: { id: input.planId },
    });
    if (!plan) throw new BadRequestException('Unknown plan');

    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.organization.update({
        where: { id },
        data: {
          planId: input.planId,
          planStatus: input.status,
          planEndsAt: input.endsAt,
          requestedPlanId: null,
          requestedAt: null,
        },
        include: clinicInclude,
      });
      await this.audit.record(
        {
          organizationId: id,
          actorType: 'USER',
          actorUserId: auth.userId,
          entityType: 'Subscription',
          entityId: id,
          action: 'plan_changed',
          before: snapshot(before),
          after: snapshot(updated),
        },
        tx,
      );
      return updated;
    });
    return toClinicDto(row);
  }

  async offer(): Promise<AdminOfferDto> {
    const [plans, settings] = await Promise.all([
      this.prisma.plan.findMany({
        orderBy: { position: 'asc' },
        include: { _count: { select: { organizations: true } } },
      }),
      this.prisma.platformSettings.findUniqueOrThrow({ where: { id: 1 } }),
    ]);
    const { trialEnabled, trialDays, yearlyFreeMonths, comingSoon } = settings;
    return {
      plans: plans.map((p) => ({
        ...toPlanDto(p),
        clinics: p._count.organizations,
      })),
      settings: { trialEnabled, trialDays, yearlyFreeMonths, comingSoon },
    };
  }

  async updatePlan(id: string, input: UpdatePlanInput): Promise<AdminOfferDto> {
    const { count } = await this.prisma.plan.updateMany({
      where: { id },
      data: input,
    });
    if (count === 0) throw new NotFoundException('Plan not found');
    return this.offer();
  }

  async updateSettings(input: UpdateOfferInput): Promise<AdminOfferDto> {
    await this.prisma.platformSettings.update({
      where: { id: 1 },
      data: input,
    });
    return this.offer();
  }
}

/** The same rule as planState, for the database. */
function clinicFilters(): Record<
  AdminClinicsFilter,
  Prisma.OrganizationWhereInput
> {
  const now = new Date();
  const running = { OR: [{ planEndsAt: null }, { planEndsAt: { gt: now } }] };
  return {
    all: {},
    requests: { requestedPlanId: { not: null } },
    trial: { planStatus: 'TRIAL', ...running },
    active: { planStatus: 'ACTIVE', ...running },
    expired: { planEndsAt: { lte: now } },
  };
}

function snapshot(
  org: Pick<ClinicRow, 'planId' | 'planStatus' | 'planEndsAt'>,
) {
  return {
    planId: org.planId,
    status: org.planStatus,
    endsAt: org.planEndsAt?.toISOString() ?? null,
  };
}

function toClinicDto(row: ClinicRow): AdminClinicDto {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    timezone: row.timezone,
    createdAt: row.createdAt.toISOString(),
    owner: row.memberships[0]?.user ?? null,
    planId: row.planId,
    status: row.planStatus,
    state: planState(row),
    endsAt: row.planEndsAt?.toISOString() ?? null,
    requestedPlanId: row.requestedPlanId,
    requestedAt: row.requestedAt?.toISOString() ?? null,
    dentists: row._count.dentists,
    receptionists: row._count.memberships,
    patients: row._count.patients,
  };
}
