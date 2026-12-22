import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, type JobsOptions } from 'bullmq';
import {
  NOTIFICATIONS_QUEUE,
  notificationJobId,
  REMINDER_OFFSETS_MS,
  type NotificationJobData,
  type NotificationKind,
} from './notification-jobs';

export interface ScheduledAppointment {
  id: string;
  organizationId: string;
  startsAt: Date;
}

const JOB_OPTIONS: JobsOptions = {
  attempts: 4,
  backoff: { type: 'exponential', delay: 30_000 },
  removeOnComplete: { age: 7 * 86_400 },
  removeOnFail: { age: 30 * 86_400 },
};

/**
 * Plans the emails of an appointment as BullMQ jobs. Queue errors are
 * logged, never thrown: a Redis outage must not block a booking.
 */
@Injectable()
export class NotificationsQueue implements OnModuleDestroy {
  private readonly logger = new Logger(NotificationsQueue.name);
  readonly queue: Queue<NotificationJobData>;

  constructor(config: ConfigService) {
    this.queue = new Queue<NotificationJobData>(NOTIFICATIONS_QUEUE, {
      connection: { url: config.getOrThrow<string>('REDIS_URL') },
      prefix: config.get<string>('BULLMQ_PREFIX') ?? 'dentalflow',
      defaultJobOptions: JOB_OPTIONS,
    });
    this.queue.on('error', (error) =>
      this.logger.warn(`Queue error: ${error.message}`),
    );
  }

  /** New booking: confirmation now, reminders 24 h and 2 h before. */
  async booked(
    appt: ScheduledAppointment,
    manageToken?: string,
  ): Promise<void> {
    await this.safely(async () => {
      await this.add(appt, 'CONFIRMATION', 0, manageToken);
      await this.addReminders(appt);
    });
  }

  /** Moved: drop the old reminders, tell the patient, plan new ones. */
  async moved(
    appt: ScheduledAppointment,
    previousStartsAt: Date,
  ): Promise<void> {
    await this.safely(async () => {
      await this.removeReminders(appt.id, previousStartsAt);
      await this.add(appt, 'RESCHEDULED', 0);
      await this.addReminders(appt);
    });
  }

  async cancelled(appt: ScheduledAppointment): Promise<void> {
    await this.safely(async () => {
      await this.removeReminders(appt.id, appt.startsAt);
      await this.add(appt, 'CANCELLATION', 0);
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue.close();
  }

  private async addReminders(appt: ScheduledAppointment): Promise<void> {
    for (const kind of ['REMINDER_24H', 'REMINDER_2H'] as const) {
      const delay =
        appt.startsAt.getTime() - REMINDER_OFFSETS_MS[kind]! - Date.now();
      // Booked too late for this reminder: skip it.
      if (delay > 0) await this.add(appt, kind, delay);
    }
  }

  private async removeReminders(
    appointmentId: string,
    startsAt: Date,
  ): Promise<void> {
    for (const kind of ['REMINDER_24H', 'REMINDER_2H'] as const) {
      // A job that is already running can't be removed; the worker's
      // re-check skips it anyway.
      await this.queue
        .remove(notificationJobId(kind, appointmentId, startsAt))
        .catch(() => 0);
    }
  }

  private async add(
    appt: ScheduledAppointment,
    kind: NotificationKind,
    delay: number,
    manageToken?: string,
  ): Promise<void> {
    const data: NotificationJobData = {
      organizationId: appt.organizationId,
      appointmentId: appt.id,
      kind,
      startsAt: appt.startsAt.toISOString(),
      ...(manageToken ? { manageToken } : {}),
    };
    await this.queue.add(kind, data, {
      jobId: notificationJobId(kind, appt.id, appt.startsAt),
      delay,
    });
  }

  private async safely(work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      this.logger.error(
        `Could not queue notifications: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
