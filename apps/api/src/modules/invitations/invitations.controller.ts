import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  acceptInvitationSchema,
  createInvitationSchema,
  type AcceptInvitationInput,
  type AuthResponse,
  type CreateInvitationInput,
  type CreatedInvitationDto,
  type InvitationDto,
  type InvitationPreviewDto,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser, Public, Roles } from '../../common/auth/decorators';
import { AllowExpired } from '../../common/plan/plan.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { InvitationsService } from './invitations.service';

@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Roles('OWNER')
  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createInvitationSchema))
    body: CreateInvitationInput,
  ): Promise<CreatedInvitationDto> {
    return this.invitations.create(user, body);
  }

  @Roles('OWNER')
  @Get()
  list(@CurrentUser() user: AuthUser): Promise<InvitationDto[]> {
    return this.invitations.list(user);
  }

  @Roles('OWNER')
  @AllowExpired()
  @Delete(':id')
  @HttpCode(204)
  revoke(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    return this.invitations.revoke(user, id);
  }

  @Public()
  @Get('preview')
  preview(@Query('token') token: string): Promise<InvitationPreviewDto> {
    return this.invitations.preview(token ?? '');
  }

  @Public()
  @Post('accept')
  @HttpCode(200)
  accept(
    @Body(new ZodValidationPipe(acceptInvitationSchema))
    body: AcceptInvitationInput,
  ): Promise<AuthResponse> {
    return this.invitations.accept(body);
  }
}
