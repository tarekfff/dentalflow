import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  createDentistSchema,
  updateDentistSchema,
  weeklyAvailabilitySchema,
  type AvailabilitySlot,
  type CreateDentistInput,
  type DentistDto,
  type SavedDentistDto,
  type UpdateDentistInput,
  type WeeklyAvailabilityInput,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser, Roles } from '../../common/auth/decorators';
import { AllowExpired, RequiresFeature } from '../../common/plan/plan.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { DentistsService } from './dentists.service';

const uuid = new ParseUUIDPipe();

/** The clinic's normal week. */
@Controller('organization/hours')
export class ClinicHoursController {
  constructor(private readonly dentists: DentistsService) {}

  @Get()
  get(@CurrentUser() user: AuthUser): Promise<AvailabilitySlot[]> {
    return this.dentists.getClinicHours(user);
  }

  @Roles('OWNER')
  @Put()
  set(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(weeklyAvailabilitySchema))
    body: WeeklyAvailabilityInput,
  ): Promise<AvailabilitySlot[]> {
    return this.dentists.setClinicHours(user, body);
  }
}

@Controller('dentists')
export class DentistsController {
  constructor(private readonly dentists: DentistsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<DentistDto[]> {
    return this.dentists.list(user);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
  ): Promise<DentistDto> {
    return this.dentists.get(user, id);
  }

  @Roles('OWNER')
  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createDentistSchema)) body: CreateDentistInput,
  ): Promise<SavedDentistDto> {
    return this.dentists.create(user, body);
  }

  @Roles('OWNER')
  /** Once the plan is over a dentist can still be archived, to fit a smaller plan. */
  @AllowExpired()
  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(updateDentistSchema)) body: UpdateDentistInput,
  ): Promise<SavedDentistDto> {
    return this.dentists.update(user, id, body);
  }

  @Get(':id/availability')
  availability(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
  ): Promise<AvailabilitySlot[]> {
    return this.dentists.getAvailability(user, id);
  }

  /** A dentist only changes their own; the service checks it. */
  @Roles('OWNER', 'DENTIST')
  @RequiresFeature('DENTIST_ACCOUNTS')
  @Put(':id/availability')
  setAvailability(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(weeklyAvailabilitySchema))
    body: WeeklyAvailabilityInput,
  ): Promise<AvailabilitySlot[]> {
    return this.dentists.setAvailability(user, id, body);
  }

  @Roles('OWNER', 'DENTIST')
  @Delete(':id/availability')
  followClinicHours(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
  ): Promise<AvailabilitySlot[]> {
    return this.dentists.followClinicHours(user, id);
  }
}
