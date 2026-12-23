import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { includes } from '../../common/plan/clinic-plan';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import { WhatsappQueue } from '../whatsapp/whatsapp.queue';
import {
  notificationInclude,
  staleReason,
  whatsappNumber,
} from './notification-check';
import type { NotificationJobData } from './notification-jobs';
import { buildMessage } from './notification-messages';

/** 'whatsapp': no email to send, the message went to the WhatsApp queue. */
export type ProcessResult = 'sent' | 'skipped' | 'duplicate' | 'whatsapp';

/**
 * Sends one notification by email, and hands it to the WhatsApp queue when the
 * patient chose WhatsApp. Re-reads the appointment first: a job planned
 * for a visit that was moved, cancelled or already happened is skipped.
 */
@Injectable()
export class NotificationsProcessor {
  private readonly logger = new Logger(NotificationsProcessor.name);
  private readonly appUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly whatsapp: WhatsappQueue,
    config: ConfigService,
  ) {
    this.appUrl = (
      config.get<string>('APP_URL') ?? 'http://localhost:3000'
    ).replace(/\/$/, '');
  }

  async process(
    jobId: string,
    data: NotificationJobData,
    { lastAttempt = true }: { lastAttempt?: boolean } = {},
  ): Promise<ProcessResult> {
    const already = await this.prisma.notification.findUnique({
      where: { jobId },
    });
    if (already) return 'duplicate';

    const appt = await this.prisma.appointment.findFirst({
      where: { id: data.appointmentId, organizationId: data.organizationId },
      include: notificationInclude,
    });
    const record = (
      status: 'SENT' | 'SKIPPED' | 'FAILED',
      detail?: string,
      extra: { recipient?: string; subject?: string } = {},
    ) =>
      this.prisma.notification.create({
        data: {
          organizationId: data.organizationId,
          appointmentId: appt ? appt.id : null,
          kind: data.kind,
          status,
          jobId,
          detail: detail ?? null,
          recipient: extra.recipient ?? null,
          subject: extra.subject ?? null,
        },
      });

    const reason = staleReason(data, appt);
    if (reason || !appt) {
      await record('SKIPPED', reason ?? undefined);
      return 'skipped';
    }

    // WhatsApp has its own queue, so an outage there never delays an email.
    const number = whatsappNumber(appt);
    if (number) {
      await this.whatsapp.enqueue(jobId, data, {
        number,
        linked: Boolean(appt.organization.whatsapp?.linkedAt),
      });
    }
    const planSkips =
      data.kind.startsWith('REMINDER') &&
      !includes(appt.organization, 'EMAIL_REMINDERS');
    if (!appt.patient.email || planSkips) {
      if (number) return 'whatsapp';
      await record(
        'SKIPPED',
        planSkips ? 'not in the plan' : 'patient has no email',
      );
      return 'skipped';
    }

    const message = buildMessage(data.kind, {
      to: appt.patient.email,
      patientFirstName: appt.patient.firstName,
      clinicName: appt.organization.name,
      serviceName: appt.service.name,
      dentistName: appt.dentist.displayName,
      startsAt: appt.startsAt,
      timeZone: appt.organization.timezone,
      manageUrl: data.manageToken
        ? `${this.appUrl}/rdv/${data.manageToken}`
        : undefined,
    });
    try {
      await this.mail.send(message);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Sending ${jobId} failed: ${detail}`);
      // Earlier attempts are retried by BullMQ; only the last one is recorded.
      if (lastAttempt)
        await record('FAILED', detail, {
          recipient: message.to,
          subject: message.subject,
        });
      throw error;
    }
    await record('SENT', undefined, {
      recipient: message.to,
      subject: message.subject,
    });
    return 'sent';
  }
}
