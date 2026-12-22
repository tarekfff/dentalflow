import { Controller, Get, Query } from '@nestjs/common';
import {
  reportQuerySchema,
  type FinanceReportDto,
  type OverviewReportDto,
  type ReportQuery,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser, Roles } from '../../common/auth/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('overview')
  overview(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(reportQuerySchema)) query: ReportQuery,
  ): Promise<OverviewReportDto> {
    return this.reports.overview(user, query.period);
  }

  /** Money is for the owner only. */
  @Roles('OWNER')
  @Get('finance')
  finance(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(reportQuerySchema)) query: ReportQuery,
  ): Promise<FinanceReportDto> {
    return this.reports.finance(user, query.period);
  }
}
