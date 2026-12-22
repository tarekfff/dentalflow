import { Module } from '@nestjs/common';
import { InvitationsModule } from '../invitations/invitations.module';
import { DentistsController } from './dentists.controller';
import { DentistsService } from './dentists.service';

@Module({
  imports: [InvitationsModule],
  controllers: [DentistsController],
  providers: [DentistsService],
  exports: [DentistsService],
})
export class DentistsModule {}
