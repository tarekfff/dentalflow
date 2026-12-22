import { Global, Module } from '@nestjs/common';
import { NotificationsProcessor } from './notifications.processor';
import { NotificationsQueue } from './notifications.queue';
import { NotificationsWorker } from './notifications.worker';

@Global()
@Module({
  providers: [NotificationsQueue, NotificationsProcessor, NotificationsWorker],
  exports: [NotificationsQueue, NotificationsProcessor],
})
export class NotificationsModule {}
