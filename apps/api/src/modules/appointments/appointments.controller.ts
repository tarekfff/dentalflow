import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  appointmentListQuerySchema,
  cancelAppointmentSchema,
  createAppointmentSchema,
  freeSlotsQuerySchema,
  moveAppointmentSchema,
  updateAppointmentStatusSchema,
  type AppointmentDto,
  type AppointmentHistoryDto,
  type AppointmentListQuery,
  type CancelAppointmentInput,
  type CreateAppointmentValues,
  type FreeSlotDto,
  type FreeSlotsQuery,
  type MoveAppointmentValues,
  type UpdateAppointmentStatusInput,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/auth/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AppointmentsService } from './appointments.service';

const uuid = new ParseUUIDPipe();

/** Every member of the clinic can book and manage appointments. */
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(appointmentListQuerySchema))
    query: AppointmentListQuery,
  ): Promise<AppointmentDto[]> {
    return this.appointments.list(user, query);
  }

  @Get('free-slots')
  freeSlots(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(freeSlotsQuerySchema)) query: FreeSlotsQuery,
  ): Promise<FreeSlotDto[]> {
    return this.appointments.freeSlots(user, query);
  }

  @Get(':id/history')
  history(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
  ): Promise<AppointmentHistoryDto> {
    return this.appointments.history(user, id);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
  ): Promise<AppointmentDto> {
    return this.appointments.get(user, id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createAppointmentSchema))
    body: CreateAppointmentValues,
  ): Promise<AppointmentDto> {
    return this.appointments.create(user, body);
  }

  @Patch(':id/move')
  move(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(moveAppointmentSchema))
    body: MoveAppointmentValues,
  ): Promise<AppointmentDto> {
    return this.appointments.move(user, id, body);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(cancelAppointmentSchema))
    body: CancelAppointmentInput,
  ): Promise<AppointmentDto> {
    return this.appointments.cancel(user, id, body);
  }

  @Patch(':id/status')
  setStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(updateAppointmentStatusSchema))
    body: UpdateAppointmentStatusInput,
  ): Promise<AppointmentDto> {
    return this.appointments.setStatus(user, id, body);
  }
}
