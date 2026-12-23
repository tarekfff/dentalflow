import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import {
  whatsappPairingSchema,
  type WhatsappLinkDto,
  type WhatsappPairingCodeDto,
  type WhatsappPairingValues,
  type WhatsappStatusDto,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { CurrentUser, Roles } from '../../common/auth/decorators';
import { AllowExpired, RequiresFeature } from '../../common/plan/plan.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { WhatsappService } from './whatsapp.service';

/** The clinic's WhatsApp. Everyone sees its state; only the owner links it. */
@Controller('whatsapp')
export class WhatsappController {
  constructor(private readonly whatsapp: WhatsappService) {}

  @Get()
  status(@CurrentUser() user: AuthUser): Promise<WhatsappStatusDto> {
    return this.whatsapp.status(user.organizationId);
  }

  @RequiresFeature('WHATSAPP')
  @Get('link')
  @Roles('OWNER')
  link(@CurrentUser() user: AuthUser): Promise<WhatsappLinkDto> {
    return this.whatsapp.link(user.organizationId);
  }

  @RequiresFeature('WHATSAPP')
  @Post('connect')
  @HttpCode(200)
  @Roles('OWNER')
  connect(@CurrentUser() user: AuthUser): Promise<WhatsappStatusDto> {
    return this.whatsapp.connect(user.organizationId);
  }

  @RequiresFeature('WHATSAPP')
  @Post('pairing-code')
  @HttpCode(200)
  @Roles('OWNER')
  pairingCode(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(whatsappPairingSchema))
    body: WhatsappPairingValues,
  ): Promise<WhatsappPairingCodeDto> {
    return this.whatsapp.pairingCode(user.organizationId, body.phone);
  }

  @AllowExpired()
  @Post('cancel')
  @HttpCode(200)
  @Roles('OWNER')
  cancel(@CurrentUser() user: AuthUser): Promise<WhatsappStatusDto> {
    return this.whatsapp.cancelLink(user.organizationId);
  }

  @AllowExpired()
  @Post('disconnect')
  @HttpCode(200)
  @Roles('OWNER')
  disconnect(@CurrentUser() user: AuthUser): Promise<WhatsappStatusDto> {
    return this.whatsapp.disconnect(user.organizationId);
  }
}
