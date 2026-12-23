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
  createFollowUpSchema,
  followUpActionSchema,
  followUpListQuerySchema,
  updateFollowUpSchema,
  type CreateFollowUpValues,
  type FollowUpActionInput,
  type FollowUpDto,
  type FollowUpListQuery,
  type UpdateFollowUpValues,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser } from '../../common/auth/decorators';
import { RequiresFeature } from '../../common/plan/plan.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { FollowUpsService } from './follow-ups.service';

const uuid = new ParseUUIDPipe();

/** Dentists create follow-ups; reception works through them. Every role can do both. */
@RequiresFeature('FOLLOW_UPS')
@Controller('follow-ups')
export class FollowUpsController {
  constructor(private readonly followUps: FollowUpsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(followUpListQuerySchema))
    query: FollowUpListQuery,
  ): Promise<FollowUpDto[]> {
    return this.followUps.list(user, query);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
  ): Promise<FollowUpDto> {
    return this.followUps.get(user, id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createFollowUpSchema))
    body: CreateFollowUpValues,
  ): Promise<FollowUpDto> {
    return this.followUps.create(user, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(updateFollowUpSchema))
    body: UpdateFollowUpValues,
  ): Promise<FollowUpDto> {
    return this.followUps.update(user, id, body);
  }

  @Post(':id/status')
  @HttpCode(200)
  act(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(followUpActionSchema))
    body: FollowUpActionInput,
  ): Promise<FollowUpDto> {
    return this.followUps.act(user, id, body);
  }
}
