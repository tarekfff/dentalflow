import { zonedDate } from '@dentalflow/validation';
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
    changeLine(kind, c),
    '',
    c.clinicName,
  ];
  return { to: c.to, subject: SUBJECTS[kind](c), text: lines.join('\n') };
}

/** The same message for WhatsApp, where *stars* make bold text. */
export function buildWhatsappText(
  kind: NotificationKind,
  c: Omit<MessageContext, 'to'>,
  now = new Date(),
): string {
  return [
    `*${c.clinicName}*`,
    '',
    `Bonjour ${c.patientFirstName},`,
    kind.startsWith('REMINDER') ? reminderIntro(c, now) : INTROS[kind],
    '',
    `📅 ${when(c.startsAt, c.timeZone)}`,
    `🦷 ${c.serviceName}`,
    `👤 ${c.dentistName}`,
    '',
    changeLine(kind, c),
  ].join('\n');
}

/** A reminder can go out late, so its words follow the clock and not its kind. */
function reminderIntro(
  c: Pick<MessageContext, 'startsAt' | 'timeZone'>,
  now: Date,
): string {
  const visit = zonedDate(c.startsAt, c.timeZone);
  if (visit === zonedDate(now, c.timeZone))
    return "Nous vous rappelons votre rendez-vous d'aujourd'hui.";
  const tomorrow = zonedDate(
    new Date(now.getTime() + 24 * 3_600_000),
    c.timeZone,
  );
  return visit === tomorrow
    ? INTROS.REMINDER_24H
    : 'Nous vous rappelons votre rendez-vous.';
}

function changeLine(
  kind: NotificationKind,
  c: Pick<MessageContext, 'manageUrl'>,
): string {
  if (kind === 'CANCELLATION')
    return 'Pour reprendre rendez-vous, contactez le cabinet.';
  return c.manageUrl
    ? `Pour annuler ou déplacer : ${c.manageUrl}`
    : 'Pour annuler ou déplacer, contactez le cabinet.';
}
