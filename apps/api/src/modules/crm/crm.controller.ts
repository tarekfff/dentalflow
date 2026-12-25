import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  bookLeadSchema,
  createInteractionSchema,
  createLeadSchema,
  crmReportQuerySchema,
  leadListQuerySchema,
  moveLeadSchema,
  updateLeadSchema,
  winBackFollowUpsSchema,
  winBackQuerySchema,
  type AppointmentDto,
  type BookLeadValues,
  type CreateInteractionValues,
  type CreateLeadValues,
  type CrmReportDto,
  type CrmReportQuery,
  type CrmSummaryDto,
  type LeadDetailDto,
  type LeadDto,
  type LeadListQuery,
  type MoveLeadInput,
  type UpdateLeadValues,
  type WinBackDto,
  type WinBackFollowUpsInput,
  type WinBackQuery,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/auth/decorators';
import { assertFeature } from '../../common/plan/clinic-plan';
import { RequiresFeature } from '../../common/plan/plan.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { CrmReportService } from './crm-report.service';
import { LeadsService } from './leads.service';
import { WinBackService } from './win-back.service';

const uuid = new ParseUUIDPipe();

/** The whole team answers requests and brings patients back. */
@RequiresFeature('CRM')
@Controller('crm')
export class CrmController {
  constructor(
    private readonly leads: LeadsService,
    private readonly winBack: WinBackService,
    private readonly reports: CrmReportService,
  ) {}

  @Get('summary')
  summary(@CurrentUser() user: AuthUser): Promise<CrmSummaryDto> {
    return this.reports.summary(user);
  }

  @Get('report')
  report(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(crmReportQuerySchema)) query: CrmReportQuery,
  ): Promise<CrmReportDto> {
    return this.reports.report(user, query.period);
  }

  // ---------- requests ----------

  @Get('leads')
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(leadListQuerySchema)) query: LeadListQuery,
  ): Promise<LeadDto[]> {
    return this.leads.list(user, query);
  }

  @Get('leads/:id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
  ): Promise<LeadDetailDto> {
    return this.leads.get(user, id);
  }

  @Post('leads')
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createLeadSchema)) body: CreateLeadValues,
  ): Promise<LeadDto> {
    return this.leads.create(user, body);
  }

  @Patch('leads/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(updateLeadSchema)) body: UpdateLeadValues,
  ): Promise<LeadDto> {
    return this.leads.update(user, id, body);
  }

  @Delete('leads/:id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
  ): Promise<void> {
    return this.leads.remove(user, id);
  }

  @Post('leads/:id/stage')
  @HttpCode(200)
  move(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(moveLeadSchema)) body: MoveLeadInput,
  ): Promise<LeadDto> {
    return this.leads.move(user, id, body);
  }

  @Post('leads/:id/interactions')
  log(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(createInteractionSchema))
    body: CreateInteractionValues,
  ): Promise<LeadDetailDto> {
    return this.leads.log(user, id, body);
  }

  @Post('leads/:id/book')
  book(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(bookLeadSchema)) body: BookLeadValues,
  ): Promise<AppointmentDto> {
    return this.leads.book(user, id, body);
  }

  // ---------- patients ----------

  @Get('win-back')
  patientsToBringBack(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(winBackQuerySchema)) query: WinBackQuery,
  ): Promise<WinBackDto> {
    return this.winBack.list(user, query);
  }

  @Post('win-back/follow-ups')
  createFollowUps(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(winBackFollowUpsSchema))
    body: WinBackFollowUpsInput,
  ): Promise<{ created: number }> {
    assertFeature(user.plan, 'FOLLOW_UPS');
    return this.winBack.createFollowUps(user, body);
  }

  @Post('patients/:id/interactions')
  @HttpCode(204)
  logPatient(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(createInteractionSchema))
    body: CreateInteractionValues,
  ): Promise<void> {
    return this.winBack.log(user, id, body);
  }
}
