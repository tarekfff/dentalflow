import { OPEN_STATUSES } from '@dentalflow/validation';
import type { Prisma } from '@dentalflow/database';
import { includes } from '../../common/plan/clinic-plan';
import {
  REMINDER_OFFSETS_MS,
  type NotificationJobData,
} from './notification-jobs';

/** What a message needs to know about its appointment. */
export const notificationInclude = {
  organization: {
    select: {
      name: true,
      timezone: true,
      planId: true,
      planStatus: true,
      planEndsAt: true,
      plan: true,
      whatsapp: { select: { sessionId: true, state: true, linkedAt: true } },
    },
  },
  patient: {
    select: {
      firstName: true,
      email: true,
      phone: true,
      preferredChannel: true,
    },
  },
  service: { select: { name: true } },
  dentist: { select: { displayName: true } },
} satisfies Prisma.AppointmentInclude;

export type NotifiableAppointment = Prisma.AppointmentGetPayload<{
  include: typeof notificationInclude;
}>;

/** Why a planned message no longer makes sense, or null when it does. */
export function staleReason(
  data: NotificationJobData,
  appt: NotifiableAppointment | null,
): string | null {
  if (!appt) return 'appointment not found';
  if (data.kind === 'CANCELLATION') {
    return appt.status === 'CANCELLED'
      ? null
      : 'appointment is no longer cancelled';
  }
  if (!OPEN_STATUSES.includes(appt.status))
    return `appointment is ${appt.status}`;
  if (appt.startsAt.getTime() !== new Date(data.startsAt).getTime())
    return 'appointment was moved';
  if (data.kind.startsWith('REMINDER') && appt.startsAt.getTime() <= Date.now())
    return 'appointment already started';
  return null;
}

/** The same for a message that may have waited for hours. */
export function lateReason(
  data: NotificationJobData,
  appt: NotifiableAppointment,
): string | null {
  const left = appt.startsAt.getTime() - Date.now();
  if (left <= 0) return 'appointment already started';
  if (data.kind === 'REMINDER_24H' && left <= REMINDER_OFFSETS_MS.REMINDER_2H!)
    return 'the 2 h reminder replaces it';
  return null;
}

/**
 * The number for WhatsApp messages, or null when the clinic's plan has no WhatsApp
 * or the patient did not choose it. Online, only the patient's own switch counts.
 */
export function whatsappNumber(appt: NotifiableAppointment): string | null {
  if (!includes(appt.organization, 'WHATSAPP')) return null;
  if (appt.whatsappPhone) return appt.whatsappPhone;
  return appt.source === 'STAFF' && appt.patient.preferredChannel === 'WHATSAPP'
    ? appt.patient.phone
    : null;
}
