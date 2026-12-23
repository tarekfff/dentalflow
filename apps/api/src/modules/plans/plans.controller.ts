import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import {
  choosePlanSchema,
  type ChoosePlanInput,
  type PlanOfferDto,
  type SubscriptionDto,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser, Public, Roles } from '../../common/auth/decorators';
import { AllowExpired } from '../../common/plan/plan.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { PlansService } from './plans.service';

@Controller()
export class PlansController {
  constructor(private readonly plans: PlansService) {}

  /** For the home page and sign up. */
  @Public()
  @Get('public/plans')
  offer(): Promise<PlanOfferDto> {
    return this.plans.offer();
  }

  @Get('subscription')
  subscription(@CurrentUser() user: AuthUser): Promise<SubscriptionDto> {
    return this.plans.subscription(user);
  }

  @Roles('OWNER')
  @AllowExpired()
  @Post('subscription/plan')
  @HttpCode(200)
  choose(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(choosePlanSchema)) body: ChoosePlanInput,
  ): Promise<SubscriptionDto> {
    return this.plans.choose(user, body.planId);
  }
}
