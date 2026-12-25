import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  patientListQuerySchema,
  patientSchema,
  updatePatientSchema,
  type PatientDto,
  type PatientListDto,
  type PatientListQuery,
  type PatientValues,
  type TimelineEntryDto,
  type UpdatePatientValues,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/auth/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { PatientsService } from './patients.service';

/** Every member of the clinic can manage patients. */
@Controller('patients')
export class PatientsController {
  constructor(private readonly patients: PatientsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(patientListQuerySchema))
    query: PatientListQuery,
  ): Promise<PatientListDto> {
    return this.patients.list(user, query);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<PatientDto> {
    return this.patients.get(user, id);
  }

  @Get(':id/timeline')
  timeline(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<TimelineEntryDto[]> {
    return this.patients.timeline(user, id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(patientSchema)) body: PatientValues,
  ): Promise<PatientDto> {
    return this.patients.create(user, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updatePatientSchema))
    body: UpdatePatientValues,
  ): Promise<PatientDto> {
    return this.patients.update(user, id, body);
  }
}
