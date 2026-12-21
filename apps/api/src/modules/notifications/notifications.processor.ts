import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OPEN_STATUSES } from '@dentalflow/validation';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import type { NotificationJobData } from './notification-jobs';
import { buildMessage } from './notification-messages';

export type ProcessResult = 'sent' | 'skipped' | 'duplicate';

/**
 * Sends one notification. Re-reads the appointment first: a job planned
 * for a visit that was moved, cancelled or already happened is skipped.
 */
@Injectable()
export class NotificationsProcessor {
  private readonly logger = new Logger(NotificationsProcessor.name);
  private readonly appUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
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
      include: {
        organization: { select: { name: true, timezone: true } },
        patient: { select: { firstName: true, email: true } },
        service: { select: { name: true } },
        dentist: { select: { displayName: true } },
      },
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

    const reason = !appt
      ? 'appointment not found'
      : data.kind === 'CANCELLATION'
        ? appt.status === 'CANCELLED'
          ? null
          : 'appointment is no longer cancelled'
        : !OPEN_STATUSES.includes(appt.status)
          ? `appointment is ${appt.status}`
          : appt.startsAt.getTime() !== new Date(data.startsAt).getTime()
            ? 'appointment was moved'
            : data.kind.startsWith('REMINDER') &&
                appt.startsAt.getTime() <= Date.now()
              ? 'appointment already started'
              : !appt.patient.email
                ? 'patient has no email'
                : null;
    if (reason || !appt) {
      await record('SKIPPED', reason ?? undefined);
      return 'skipped';
    }
    if (!appt.patient.email) {
      await record('SKIPPED', 'patient has no email');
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
