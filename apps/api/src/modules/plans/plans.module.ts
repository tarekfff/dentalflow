import { Global, Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { PlansController } from './plans.controller';
import { PlansService } from './plans.service';

@Global()
@Module({
  controllers: [PlansController, AdminController],
  providers: [PlansService, AdminService],
  exports: [PlansService],
})
export class PlansModule {}
