import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  lateReason,
  notificationInclude,
  staleReason,
  whatsappNumber,
} from '../notifications/notification-check';
import type { NotificationJobData } from '../notifications/notification-jobs';
import { buildWhatsappText } from '../notifications/notification-messages';
import { WhatsappError, WhatsappProvider } from './whatsapp-provider';

/** `holdMs`: not now, look again after this time. */
export type WhatsappResult =
  'sent' | 'skipped' | 'failed' | 'duplicate' | { holdMs: number };

/** A reconnect releases waiting messages at once; this is only the fallback. */
export const HOLD_MS = 5 * 60_000;

/**
 * Sends one WhatsApp message. Re-reads the appointment first, since the message
 * may have waited. An outage never fails a message: it goes back to waiting.
 */
@Injectable()
export class WhatsappProcessor {
  private readonly logger = new Logger(WhatsappProcessor.name);
  private readonly appUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly provider: WhatsappProvider,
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
  ): Promise<WhatsappResult> {
    const row = await this.prisma.notification.findUnique({ where: { jobId } });
    if (row?.status !== 'QUEUED') return 'duplicate';

    const finish = async (
      status: 'SENT' | 'SKIPPED' | 'FAILED',
      detail: string | null = null,
      recipient = row.recipient,
    ) => {
      await this.prisma.notification.updateMany({
        where: { id: row.id, status: 'QUEUED' },
        data: { status, detail, recipient, sentAt: new Date() },
      });
    };

    const appt = await this.prisma.appointment.findFirst({
      where: { id: data.appointmentId, organizationId: data.organizationId },
      include: notificationInclude,
    });
    // The number is read again too: the patient can change it or say no.
    const number = appt && whatsappNumber(appt);
    const connection = appt?.organization.whatsapp;
    const reason =
      staleReason(data, appt) ??
      lateReason(data, appt!) ??
      (!number
        ? 'patient turned WhatsApp off'
        : !connection?.linkedAt
          ? 'clinic turned WhatsApp off'
          : null);
    if (reason || !appt || !number || !connection) {
      await finish('SKIPPED', reason);
      return 'skipped';
    }
    if (connection.state !== 'CONNECTED') return { holdMs: HOLD_MS };

    const text = buildWhatsappText(data.kind, {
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
      const chatId = await this.provider.findChat(connection.sessionId, number);
      if (!chatId) {
        await finish('FAILED', 'number is not on WhatsApp', number);
        return 'failed';
      }
      await this.provider.sendText(connection.sessionId, chatId, text, jobId);
    } catch (error) {
      return this.onError(jobId, connection.sessionId, error, {
        lastAttempt,
        fail: (detail) => finish('FAILED', detail, number),
      });
    }
    await finish('SENT', null, number);
    return 'sent';
  }

  private async onError(
    jobId: string,
    sessionId: string,
    error: unknown,
    {
      lastAttempt,
      fail,
    }: { lastAttempt: boolean; fail: (detail: string) => Promise<void> },
  ): Promise<WhatsappResult> {
    const detail = error instanceof Error ? error.message : String(error);
    const kind = error instanceof WhatsappError ? error.kind : 'failed';
    const retryAfterMs =
      error instanceof WhatsappError ? error.retryAfterMs : undefined;
    this.logger.warn(`Sending ${jobId}: ${kind}: ${detail}`);

    if (kind === 'unavailable' || kind === 'limited')
      return { holdMs: retryAfterMs ?? HOLD_MS };
    // OpenWA answers "refused" both to a bad request and when the session just stopped.
    if (kind === 'refused' && !(await this.isReady(sessionId)))
      return { holdMs: HOLD_MS };
    if (kind === 'failed' && !lastAttempt) throw error;
    await fail(kind === 'unknown' ? 'delivery is not known' : detail);
    return 'failed';
  }

  private async isReady(sessionId: string): Promise<boolean> {
    try {
      return (await this.provider.getSession(sessionId))?.status === 'ready';
    } catch {
      return false;
    }
  }
}
