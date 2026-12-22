import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import {
  NOTIFICATIONS_QUEUE,
  type NotificationJobData,
} from './notification-jobs';
import { NotificationsProcessor } from './notifications.processor';

/**
 * Runs the BullMQ worker inside the API process. Set
 * NOTIFICATIONS_WORKER=false to run the API without it (tests, or a
 * separate worker deployment later).
 */
@Injectable()
export class NotificationsWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsWorker.name);
  private worker?: Worker<NotificationJobData>;

  constructor(
    private readonly processor: NotificationsProcessor,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    if (this.config.get<string>('NOTIFICATIONS_WORKER') === 'false') return;
    this.worker = new Worker<NotificationJobData>(
      NOTIFICATIONS_QUEUE,
      (job) =>
        this.processor.process(job.id!, job.data, {
          lastAttempt: job.attemptsMade + 1 >= (job.opts.attempts ?? 1),
        }),
      {
        connection: {
          url: this.config.getOrThrow<string>('REDIS_URL'),
          maxRetriesPerRequest: null,
        },
        prefix: this.config.get<string>('BULLMQ_PREFIX') ?? 'dentalflow',
        concurrency: 5,
      },
    );
    this.worker.on('error', (error) =>
      this.logger.warn(`Worker error: ${error.message}`),
    );
    this.worker.on('completed', (job, result) =>
      this.logger.log(`${job.id}: ${String(result)}`),
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}
