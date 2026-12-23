import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, type JobsOptions } from 'bullmq';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { NotificationJobData } from '../notifications/notification-jobs';

export const WHATSAPP_QUEUE = 'whatsapp';
export const SEND_JOB = 'send';
export const SYNC_JOB = 'sync';
const SYNC_EVERY_MS = 30_000;

/** Space between a clinic's messages when many leave at once: bursts get numbers banned. */
const RELEASE_GAP_MS = 8_000;

const JOB_OPTIONS: JobsOptions = {
  attempts: 4,
  backoff: { type: 'exponential', delay: 30_000 },
  removeOnComplete: { age: 7 * 86_400 },
  removeOnFail: { age: 30 * 86_400 },
};

/**
 * WhatsApp messages wait here, each with a QUEUED row in Notification. While a
 * clinic's WhatsApp is out they stay as delayed jobs; `release` lets them go.
 */
@Injectable()
export class WhatsappQueue implements OnModuleDestroy {
  private readonly logger = new Logger(WhatsappQueue.name);
  readonly queue: Queue<NotificationJobData>;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.queue = new Queue<NotificationJobData>(WHATSAPP_QUEUE, {
      connection: { url: config.getOrThrow<string>('REDIS_URL') },
      prefix: config.get<string>('BULLMQ_PREFIX') ?? 'dentalflow',
      defaultJobOptions: JOB_OPTIONS,
    });
    this.queue.on('error', (error) =>
      this.logger.warn(`Queue error: ${error.message}`),
    );
  }

  /** One WhatsApp message per notification job, however often it is called. */
  async enqueue(
    notificationJobId: string,
    data: NotificationJobData,
    { number, linked }: { number: string; linked: boolean },
  ): Promise<void> {
    const jobId = `WA-${notificationJobId}`;
    const { count } = await this.prisma.notification.createMany({
      data: {
        organizationId: data.organizationId,
        appointmentId: data.appointmentId,
        kind: data.kind,
        channel: 'WHATSAPP',
        status: linked ? 'QUEUED' : 'SKIPPED',
        detail: linked ? null : 'clinic has no WhatsApp',
        jobId,
        recipient: number,
      },
      skipDuplicates: true,
    });
    if (count === 0 || !linked) return;
    try {
      await this.queue.add(SEND_JOB, data, { jobId });
    } catch (error) {
      // The row stays QUEUED, and requeueMissing picks it up later.
      this.logger.error(`Could not queue ${jobId}: ${String(error)}`);
    }
  }

  /** WhatsApp is back: send what waited, spread out. */
  async release(organizationId: string): Promise<void> {
    const rows = await this.waiting(organizationId);
    for (const [i, row] of rows.entries()) {
      const delay = i * RELEASE_GAP_MS;
      const job = await this.queue.getJob(row.jobId);
      if (!job) await this.requeue(row, delay);
      // Fails when the job just started by itself, which is what we want.
      else if (await job.isDelayed())
        await job.changeDelay(delay).catch(() => undefined);
    }
  }

  /** Puts back messages whose job was lost, for example with Redis. */
  async requeueMissing(organizationId: string): Promise<void> {
    const rows = await this.waiting(
      organizationId,
      new Date(Date.now() - 10 * 60_000),
    );
    for (const [i, row] of rows.entries()) {
      if (!(await this.queue.getJob(row.jobId)))
        await this.requeue(row, i * RELEASE_GAP_MS);
    }
  }

  /** The clinic turned WhatsApp off: nothing waits for it any more. */
  async discard(organizationId: string): Promise<void> {
    const rows = await this.waiting(organizationId);
    await this.prisma.notification.updateMany({
      where: { organizationId, channel: 'WHATSAPP', status: 'QUEUED' },
      data: { status: 'SKIPPED', detail: 'clinic turned WhatsApp off' },
    });
    for (const row of rows) await this.queue.remove(row.jobId).catch(() => 0);
  }

  async startSync(): Promise<void> {
    await this.queue.upsertJobScheduler(
      'whatsapp-sync',
      { every: SYNC_EVERY_MS },
      {
        name: SYNC_JOB,
        opts: { attempts: 1, removeOnComplete: true, removeOnFail: 5 },
      },
    );
  }

  async stopSync(): Promise<void> {
    await this.queue.removeJobScheduler('whatsapp-sync');
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue.close();
  }

  private waiting(organizationId: string, before?: Date) {
    return this.prisma.notification.findMany({
      where: {
        organizationId,
        channel: 'WHATSAPP',
        status: 'QUEUED',
        ...(before ? { createdAt: { lt: before } } : {}),
      },
      select: {
        jobId: true,
        kind: true,
        organizationId: true,
        appointmentId: true,
        appointment: { select: { startsAt: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  private async requeue(
    row: Awaited<ReturnType<WhatsappQueue['waiting']>>[number],
    delay: number,
  ): Promise<void> {
    if (!row.appointmentId || !row.appointment) return;
    // Without the manage link: only its hash is stored.
    const data: NotificationJobData = {
      organizationId: row.organizationId,
      appointmentId: row.appointmentId,
      kind: row.kind,
      startsAt:
        plannedStart(row.jobId) ?? row.appointment.startsAt.toISOString(),
    };
    await this.queue.add(SEND_JOB, data, { jobId: row.jobId, delay });
  }
}

/** The visit time in a job id (see notificationJobId); cancellations have none. */
function plannedStart(jobId: string): string | null {
  const ms = /-(\d{13})$/.exec(jobId)?.[1];
  return ms ? new Date(Number(ms)).toISOString() : null;
}
