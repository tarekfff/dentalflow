import type { MailMessage } from '../../infrastructure/mail/mail.service';
import type { NotificationKind } from './notification-jobs';

export interface MessageContext {
  to: string;
  patientFirstName: string;
  clinicName: string;
  serviceName: string;
  dentistName: string;
  startsAt: Date;
  timeZone: string;
  /** Online bookings: link to cancel or reschedule. */
  manageUrl?: string;
}

function when(date: Date, timeZone: string): string {
  const day = date.toLocaleDateString('fr-DZ', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const time = date.toLocaleTimeString('fr-DZ', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return `${day} à ${time}`;
}

const SUBJECTS: Record<NotificationKind, (c: MessageContext) => string> = {
  CONFIRMATION: (c) => `Rendez-vous enregistré · ${c.clinicName}`,
  REMINDER_24H: (c) => `Rappel : rendez-vous demain · ${c.clinicName}`,
  REMINDER_2H: (c) => `Rappel : rendez-vous dans 2 heures · ${c.clinicName}`,
  RESCHEDULED: (c) => `Rendez-vous déplacé · ${c.clinicName}`,
  CANCELLATION: (c) => `Rendez-vous annulé · ${c.clinicName}`,
};

const INTROS: Record<NotificationKind, string> = {
  CONFIRMATION: 'Votre rendez-vous est bien enregistré.',
  REMINDER_24H: 'Nous vous rappelons votre rendez-vous de demain.',
  REMINDER_2H: 'Votre rendez-vous est dans 2 heures.',
  RESCHEDULED: 'Votre rendez-vous a été déplacé. Voici le nouvel horaire.',
  CANCELLATION: 'Votre rendez-vous a été annulé.',
};

/** Plain French emails. No medical information, only the visit details. */
export function buildMessage(
  kind: NotificationKind,
  c: MessageContext,
): MailMessage {
  const lines = [
    `Bonjour ${c.patientFirstName},`,
    '',
    INTROS[kind],
    '',
    `Date : ${when(c.startsAt, c.timeZone)}`,
    `Soin : ${c.serviceName}`,
    `Dentiste : ${c.dentistName}`,
    `Cabinet : ${c.clinicName}`,
    '',
  ];
  if (kind === 'CANCELLATION') {
    lines.push('Pour reprendre rendez-vous, contactez le cabinet.');
  } else if (c.manageUrl) {
    lines.push(`Pour annuler ou déplacer : ${c.manageUrl}`);
  } else {
    lines.push('Pour annuler ou déplacer, contactez le cabinet.');
  }
  lines.push('', c.clinicName);
  return { to: c.to, subject: SUBJECTS[kind](c), text: lines.join('\n') };
}
