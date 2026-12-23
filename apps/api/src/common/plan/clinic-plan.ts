import { HttpException, HttpStatus } from '@nestjs/common';
import type { Organization, Plan } from '@dentalflow/database';
import type {
  ClinicPlanDto,
  PlanErrorBody,
  PlanFeature,
  PlanState,
} from '@dentalflow/validation';

/** Load a clinic with this to know what it may use. */
export const withPlan = { include: { plan: true } } as const;

type Subscription = Pick<
  Organization,
  'planStatus' | 'planEndsAt' | 'planId'
> & { plan: Plan };

export function planState(
  org: Pick<Organization, 'planStatus' | 'planEndsAt'>,
  now = new Date(),
): PlanState {
  return org.planEndsAt && org.planEndsAt <= now ? 'EXPIRED' : org.planStatus;
}

/**
 * What a clinic may do once its trial or paid time is over: this is the one
 * place to change it. Now: read everything, change nothing. Automatic messages
 * and online booking stop too (see `includes`).
 */
export function mayChangeData(state: PlanState): boolean {
  return state !== 'EXPIRED';
}

/** The plan has the feature and is still running. */
export function includes(org: Subscription, feature: PlanFeature): boolean {
  return mayChangeData(planState(org)) && org.plan.features.includes(feature);
}

export function toClinicPlan(org: Subscription): ClinicPlanDto {
  const { plan } = org;
  return {
    id: plan.id,
    name: plan.name,
    state: planState(org),
    endsAt: org.planEndsAt?.toISOString() ?? null,
    features: plan.features,
    maxDentists: plan.maxDentists,
    maxReceptionists: plan.maxReceptionists,
  };
}

/** 402: the web app answers it with the upgrade window. */
export class PlanException extends HttpException {
  constructor(body: PlanErrorBody) {
    super(
      {
        ...body,
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        message: 'Your plan does not allow this',
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }
}

/** For checks that depend on the request body; routes use @RequiresFeature. */
export function assertFeature(plan: ClinicPlanDto, feature: PlanFeature): void {
  if (!plan.features.includes(feature)) {
    throw new PlanException({ code: 'PLAN_FEATURE', feature });
  }
}
