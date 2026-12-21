export const NOTIFICATIONS_QUEUE = 'notifications';

export type NotificationKind =
  | 'CONFIRMATION'
  | 'REMINDER_24H'
  | 'REMINDER_2H'
  | 'RESCHEDULED'
  | 'CANCELLATION';

export interface NotificationJobData {
  organizationId: string;
  appointmentId: string;
  kind: NotificationKind;
  /** The visit time this job was planned for (UTC ISO). The worker skips the job if it changed. */
  startsAt: string;
  /** Online bookings: the manage link secret, only in the confirmation. */
  manageToken?: string;
}

export const REMINDER_OFFSETS_MS: Partial<Record<NotificationKind, number>> = {
  REMINDER_24H: 24 * 3_600_000,
  REMINDER_2H: 2 * 3_600_000,
};

/**
 * One job per appointment, kind and planned time. BullMQ refuses a second
 * job with the same id, and Notification.jobId is unique, so a reminder is
 * never queued or sent twice. (BullMQ ids can't contain ":".)
 */
export function notificationJobId(
  kind: NotificationKind,
  appointmentId: string,
  startsAt: Date | string,
): string {
  if (kind === 'CANCELLATION') return `${kind}-${appointmentId}`;
  return `${kind}-${appointmentId}-${new Date(startsAt).getTime()}`;
}
