import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  adminClinicsQuerySchema,
  updateOfferSchema,
  updatePlanSchema,
  updateSubscriptionSchema,
  type AdminClinicDto,
  type AdminClinicsDto,
  type AdminClinicsQuery,
  type AdminOfferDto,
  type UpdateOfferInput,
  type UpdatePlanInput,
  type UpdateSubscriptionInput,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/auth/decorators';
import { PlatformAdminGuard } from '../../common/auth/platform-admin.guard';
import { AllowExpired } from '../../common/plan/plan.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AdminService } from './admin.service';

/**
 * DentalFlow's own administration. The one place where a clinic id comes from
 * the request: the platform admin works on every clinic.
 */
@AllowExpired()
@UseGuards(PlatformAdminGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('clinics')
  clinics(
    @Query(new ZodValidationPipe(adminClinicsQuerySchema))
    query: AdminClinicsQuery,
  ): Promise<AdminClinicsDto> {
    return this.admin.clinics(query);
  }

  @Put('clinics/:id/subscription')
  updateSubscription(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateSubscriptionSchema))
    body: UpdateSubscriptionInput,
  ): Promise<AdminClinicDto> {
    return this.admin.updateSubscription(user, id, body);
  }

  @Get('offer')
  offer(): Promise<AdminOfferDto> {
    return this.admin.offer();
  }

  @Put('plans/:id')
  updatePlan(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updatePlanSchema)) body: UpdatePlanInput,
  ): Promise<AdminOfferDto> {
    return this.admin.updatePlan(id, body);
  }

  @Put('settings')
  updateSettings(
    @Body(new ZodValidationPipe(updateOfferSchema)) body: UpdateOfferInput,
  ): Promise<AdminOfferDto> {
    return this.admin.updateSettings(body);
  }
}
