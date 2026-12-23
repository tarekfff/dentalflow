import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DelayedError, Worker, type Job } from 'bullmq';
import type { NotificationJobData } from '../notifications/notification-jobs';
import { WhatsappProvider } from './whatsapp-provider';
import { WhatsappProcessor } from './whatsapp.processor';
import { SYNC_JOB, WHATSAPP_QUEUE, WhatsappQueue } from './whatsapp.queue';
import { WhatsappService } from './whatsapp.service';

/** Sends WhatsApp messages and watches the links. Off with NOTIFICATIONS_WORKER=false. */
@Injectable()
export class WhatsappWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WhatsappWorker.name);
  private worker?: Worker<NotificationJobData>;

  constructor(
    private readonly processor: WhatsappProcessor,
    private readonly service: WhatsappService,
    private readonly queue: WhatsappQueue,
    private readonly provider: WhatsappProvider,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    if (this.config.get<string>('NOTIFICATIONS_WORKER') === 'false') return;
    this.worker = new Worker<NotificationJobData>(
      WHATSAPP_QUEUE,
      (job, token) => this.handle(job, token),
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
    this.worker.on('completed', (job, result) => {
      if (job.name !== SYNC_JOB)
        this.logger.log(`${job.id}: ${String(result)}`);
    });

    // Not awaited: the API starts even when Redis is down.
    const schedule = this.provider.configured
      ? this.queue.startSync()
      : this.queue.stopSync();
    schedule.catch((error: unknown) =>
      this.logger.warn(`Could not schedule the sync: ${String(error)}`),
    );
  }

  /** One job of the queue: a message, or the regular check of the links. */
  async handle(
    job: Job<NotificationJobData>,
    token?: string,
  ): Promise<unknown> {
    if (job.name === SYNC_JOB) return this.service.sync();
    const result = await this.processor.process(job.id!, job.data, {
      lastAttempt: job.attemptsMade + 1 >= (job.opts.attempts ?? 1),
    });
    if (typeof result === 'object') {
      // Back to waiting, without using up one of its attempts.
      await job.moveToDelayed(Date.now() + result.holdMs, token);
      throw new DelayedError();
    }
    return result;
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}
