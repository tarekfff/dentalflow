import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PlanFeature } from '@dentalflow/validation';
import type { AuthenticatedRequest } from '../auth/auth-user';
import { assertFeature, mayChangeData, PlanException } from './clinic-plan';

const FEATURE_KEY = 'planFeature';
const ANY_PLAN_KEY = 'anyPlan';

/** The clinic's plan must include this feature. */
export const RequiresFeature = (feature: PlanFeature) =>
  SetMetadata(FEATURE_KEY, feature);

/** Also works once the plan is over: paying again, or undoing something. */
export const AllowExpired = () => SetMetadata(ANY_PLAN_KEY, true);

/**
 * Runs after AuthGuard and RolesGuard on every route: new routes that change
 * something are closed to clinics whose plan is over, without extra code.
 */
@Injectable()
export class PlanGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) return true; // public route: its service checks the clinic
    const { plan } = request.user;
    const read = <T>(key: string) =>
      this.reflector.getAllAndOverride<T | undefined>(key, [
        context.getHandler(),
        context.getClass(),
      ]);

    const changes = !['GET', 'HEAD'].includes(request.method);
    if (changes && !mayChangeData(plan.state) && !read<boolean>(ANY_PLAN_KEY)) {
      throw new PlanException({ code: 'PLAN_EXPIRED' });
    }
    const feature = read<PlanFeature>(FEATURE_KEY);
    if (feature) assertFeature(plan, feature);
    return true;
  }
}
