import { Module } from '@nestjs/common';
import { InvitationsModule } from '../invitations/invitations.module';
import {
  ClinicHoursController,
  DentistsController,
} from './dentists.controller';
import { DentistsService } from './dentists.service';

@Module({
  imports: [InvitationsModule],
  controllers: [DentistsController, ClinicHoursController],
  providers: [DentistsService],
  exports: [DentistsService],
})
export class DentistsModule {}
