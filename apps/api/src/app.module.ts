import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './infrastructure/database/database.module';
import { MailModule } from './infrastructure/mail/mail.module';
import { RedisModule } from './infrastructure/redis/redis.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { CrmModule } from './modules/crm/crm.module';
import { DentistsModule } from './modules/dentists/dentists.module';
import { FollowUpsModule } from './modules/follow-ups/follow-ups.module';
import { HealthModule } from './modules/health/health.module';
import { InvitationsModule } from './modules/invitations/invitations.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { PatientsModule } from './modules/patients/patients.module';
import { PlansModule } from './modules/plans/plans.module';
import { PublicBookingModule } from './modules/public-booking/public-booking.module';
import { ReportsModule } from './modules/reports/reports.module';
import { ServicesModule } from './modules/services/services.module';
import { StockModule } from './modules/stock/stock.module';
import { WhatsappModule } from './modules/whatsapp/whatsapp.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // The single .env file lives at the repo root; a local one can override it.
      envFilePath: ['.env', '../../.env'],
    }),
    DatabaseModule,
    RedisModule,
    MailModule,
    AuditModule,
    PlansModule,
    NotificationsModule,
    AuthModule,
    HealthModule,
    OrganizationsModule,
    InvitationsModule,
    DentistsModule,
    ServicesModule,
    PatientsModule,
    AppointmentsModule,
    FollowUpsModule,
    PublicBookingModule,
    ReportsModule,
    WhatsappModule,
    CrmModule,
    StockModule,
  ],
})
export class AppModule {}
