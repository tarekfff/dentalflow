import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@dentalflow/database';
import {
  DEFAULT_PLAN_ID,
  type PlanDto,
  type PlanLimit,
  type PlanOfferDto,
  type SubscriptionDto,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import {
  mayChangeData,
  PlanException,
  planState,
  toClinicPlan,
  withPlan,
} from '../../common/plan/clinic-plan';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import { AuditService } from '../audit/audit.service';

const DAY_MS = 86_400_000;

/** The offer, and what one clinic does with its plan. */
@Injectable()
export class PlansService {
  private readonly logger = new Logger(PlansService.name);
  private readonly appUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    this.appUrl = (
      config.get<string>('APP_URL') ?? 'http://localhost:3000'
    ).replace(/\/$/, '');
  }

  async offer(): Promise<PlanOfferDto> {
    const [plans, settings] = await Promise.all([
      this.prisma.plan.findMany({ orderBy: { position: 'asc' } }),
      this.prisma.platformSettings.findUniqueOrThrow({ where: { id: 1 } }),
    ]);
    return {
      plans: plans.map(toPlanDto),
      trialDays: settings.trialEnabled ? settings.trialDays : 0,
      yearlyFreeMonths: settings.yearlyFreeMonths,
      comingSoon: settings.comingSoon,
    };
  }

  /** The plan of a new clinic. Without a free trial it waits, read-only, for its plan. */
  async forSignUp(planId: string | undefined) {
    const { plans, trialDays } = await this.offer();
    const known = plans.some((p) => p.id === planId);
    return {
      planId: known ? planId! : DEFAULT_PLAN_ID,
      planStatus: 'TRIAL' as const,
      planEndsAt: new Date(Date.now() + trialDays * DAY_MS),
    };
  }

  async subscription({ organizationId }: AuthUser): Promise<SubscriptionDto> {
    const [org, dentists, receptionists, offer] = await Promise.all([
      this.prisma.organization.findUniqueOrThrow({
        where: { id: organizationId },
        ...withPlan,
      }),
      countUsed(this.prisma, organizationId, 'dentists'),
      countUsed(this.prisma, organizationId, 'receptionists'),
      this.offer(),
    ]);
    return {
      plan: toClinicPlan(org),
      status: org.planStatus,
      used: { dentists, receptionists },
      requestedPlanId: org.requestedPlanId,
      offer,
    };
  }

  /**
   * The owner picks a plan. During the trial it changes at once and the trial
   * keeps its end. Otherwise the platform admin gets the request.
   */
  async choose(auth: AuthUser, planId: string): Promise<SubscriptionDto> {
    const org = await this.prisma.organization.findUniqueOrThrow({
      where: { id: auth.organizationId },
      ...withPlan,
    });
    if (planState(org) !== 'TRIAL' || planId === org.planId) {
      return this.request(auth, planId);
    }
    await this.assertFits(auth.organizationId, planId);
    await this.prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id: org.id },
        data: { planId },
      });
      await this.audit.record(
        {
          organizationId: org.id,
          actorType: 'USER',
          actorUserId: auth.userId,
          entityType: 'Subscription',
          entityId: org.id,
          action: 'plan_changed',
          before: { planId: org.planId },
          after: { planId },
        },
        tx,
      );
    });
    return this.subscription(auth);
  }

  private async request(
    auth: AuthUser,
    planId: string,
  ): Promise<SubscriptionDto> {
    const plan = await this.assertFits(auth.organizationId, planId);
    // Asking twice for the same plan does not send a second e-mail.
    const { count } = await this.prisma.organization.updateMany({
      where: {
        id: auth.organizationId,
        OR: [{ requestedPlanId: null }, { requestedPlanId: { not: planId } }],
      },
      data: { requestedPlanId: planId, requestedAt: new Date() },
    });
    if (count > 0) {
      await this.audit.record({
        organizationId: auth.organizationId,
        actorType: 'USER',
        actorUserId: auth.userId,
        entityType: 'Subscription',
        entityId: auth.organizationId,
        action: 'plan_requested',
        after: { planId },
      });
      await this.tellAdmins(auth, plan.name);
    }
    return this.subscription(auth);
  }

  /** The plan, unless the clinic already has more dentists than it covers. */
  private async assertFits(organizationId: string, planId: string) {
    const plan = await this.prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) throw new ConflictException('Unknown plan');
    const dentists = await this.prisma.dentist.count({
      where: { organizationId, active: true },
    });
    if (plan.maxDentists !== null && dentists > plan.maxDentists) {
      throw new ConflictException('Too many dentists for this plan');
    }
    return plan;
  }

  private async tellAdmins(auth: AuthUser, planName: string): Promise<void> {
    const [admins, org] = await Promise.all([
      this.prisma.user.findMany({ where: { platformAdmin: true } }),
      this.prisma.organization.findUniqueOrThrow({
        where: { id: auth.organizationId },
      }),
    ]);
    for (const admin of admins) {
      try {
        await this.mail.send({
          to: admin.email,
          subject: `${org.name} demande le plan ${planName}`,
          text: [
            `${auth.name} (${auth.email}) demande le plan ${planName} pour ${org.name}.`,
            '',
            `Répondre à la demande : ${this.appUrl}/admin?filter=requests`,
          ].join('\n'),
        });
      } catch (error) {
        // The request stays on the admin page.
        this.logger.warn(
          `Could not email a plan request: ${(error as Error).message}`,
        );
      }
    }
  }

  /**
   * Call it in the transaction that adds the person. The clinic's row is locked
   * until the end, so two requests at once cannot both take the last place.
   */
  async assertRoom(
    tx: Prisma.TransactionClient,
    organizationId: string,
    limit: PlanLimit,
  ): Promise<void> {
    await tx.$queryRaw`SELECT 1 FROM "Organization" WHERE "id" = ${organizationId}::uuid FOR NO KEY UPDATE`;
    const org = await tx.organization.findUniqueOrThrow({
      where: { id: organizationId },
      ...withPlan,
    });
    if (!mayChangeData(planState(org))) {
      throw new PlanException({ code: 'PLAN_EXPIRED' });
    }
    const max =
      limit === 'dentists' ? org.plan.maxDentists : org.plan.maxReceptionists;
    if (max !== null && (await countUsed(tx, organizationId, limit)) >= max) {
      throw new PlanException({ code: 'PLAN_LIMIT', limit, max });
    }
  }
}

export function toPlanDto(plan: PlanDto): PlanDto {
  return {
    id: plan.id,
    name: plan.name,
    monthlyPrice: plan.monthlyPrice,
    maxDentists: plan.maxDentists,
    maxReceptionists: plan.maxReceptionists,
    features: plan.features,
  };
}

/** People who are there, and invitations that would add one more. */
export async function countUsed(
  db: Prisma.TransactionClient,
  organizationId: string,
  limit: PlanLimit,
): Promise<number> {
  const waiting = {
    organizationId,
    acceptedAt: null,
    revokedAt: null,
    expiresAt: { gt: new Date() },
  };
  const [there, invited] = await Promise.all(
    limit === 'dentists'
      ? [
          db.dentist.count({ where: { organizationId, active: true } }),
          db.invitation.count({
            where: { ...waiting, role: 'DENTIST', dentistId: null },
          }),
        ]
      : [
          db.membership.count({
            where: { organizationId, role: 'RECEPTIONIST' },
          }),
          db.invitation.count({ where: { ...waiting, role: 'RECEPTIONIST' } }),
        ],
  );
  return there + invited;
}
