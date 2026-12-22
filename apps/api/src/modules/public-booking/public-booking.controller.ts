import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  bookingWhatsappSchema,
  publicBookingSchema,
  publicFreeSlotsQuerySchema,
  rescheduleBookingSchema,
  type BookingWhatsappValues,
  type FreeSlotDto,
  type FreeSlotsQuery,
  type PublicBookingCreatedDto,
  type PublicBookingDto,
  type PublicBookingValues,
  type PublicClinicDto,
  type RescheduleBookingValues,
} from '@dentalflow/validation';
import { Public } from '../../common/auth/decorators';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { PublicBookingService } from './public-booking.service';

/** Endpoints for the patient-facing booking page. No login. */
@Public()
@Controller('public')
export class PublicBookingController {
  constructor(private readonly booking: PublicBookingService) {}

  @Get('clinics/:slug')
  clinic(@Param('slug') slug: string): Promise<PublicClinicDto> {
    return this.booking.clinic(slug);
  }

  @Get('clinics/:slug/free-slots')
  freeSlots(
    @Param('slug') slug: string,
    @Query(new ZodValidationPipe(publicFreeSlotsQuerySchema))
    query: FreeSlotsQuery,
  ): Promise<FreeSlotDto[]> {
    return this.booking.freeSlots(slug, query);
  }

  @Post('clinics/:slug/bookings')
  book(
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(publicBookingSchema)) body: PublicBookingValues,
  ): Promise<PublicBookingCreatedDto> {
    return this.booking.book(slug, body);
  }

  @Get('bookings/:token')
  get(@Param('token') token: string): Promise<PublicBookingDto> {
    return this.booking.get(token);
  }

  @Post('bookings/:token/cancel')
  @HttpCode(200)
  cancel(@Param('token') token: string): Promise<PublicBookingDto> {
    return this.booking.cancel(token);
  }

  @Post('bookings/:token/reschedule')
  @HttpCode(200)
  reschedule(
    @Param('token') token: string,
    @Body(new ZodValidationPipe(rescheduleBookingSchema))
    body: RescheduleBookingValues,
  ): Promise<PublicBookingDto> {
    return this.booking.reschedule(token, body);
  }

  @Post('bookings/:token/whatsapp')
  @HttpCode(200)
  whatsapp(
    @Param('token') token: string,
    @Body(new ZodValidationPipe(bookingWhatsappSchema))
    body: BookingWhatsappValues,
  ): Promise<PublicBookingDto> {
    return this.booking.setWhatsapp(token, body);
  }
}
