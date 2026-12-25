import { Module } from '@nestjs/common';
import { AppointmentsModule } from '../appointments/appointments.module';
import { CrmReportService } from './crm-report.service';
import { CrmController } from './crm.controller';
import { LeadsService } from './leads.service';
import { WinBackService } from './win-back.service';

@Module({
  imports: [AppointmentsModule],
  controllers: [CrmController],
  providers: [LeadsService, WinBackService, CrmReportService],
})
export class CrmModule {}
