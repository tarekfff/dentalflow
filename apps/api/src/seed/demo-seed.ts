import bcrypt from 'bcryptjs';
import type {
  AppointmentStatus,
  FollowUpStatus,
  PrismaClient,
} from '@dentalflow/database';
import {
  addDays,
  isoWeekday,
  normalizePhone,
  zonedDate,
  zonedTimeToUtc,
} from '@dentalflow/validation';
import { seedCrm } from './demo-crm';
import { seedStock } from './demo-stock';
import { random, type Random } from './random';

export const DEMO_SLUG = 'demo';
export const DEMO_PASSWORD = 'demo1234';
export const DEMO_TIMEZONE = 'Africa/Algiers';

export const DEMO_USERS = {
  owner: { email: 'owner@demo.dentalflow.dz', name: 'Dr Yasmine Haddad' },
  benali: { email: 'benali@demo.dentalflow.dz', name: 'Dr Karim Benali' },
  saadi: { email: 'saadi@demo.dentalflow.dz', name: 'Dr Lina Saadi' },
  reception: { email: 'accueil@demo.dentalflow.dz', name: 'Sofia Meziane' },
} as const;

const SERVICES = [
  { name: 'Consultation', durationMinutes: 30, bufferMinutes: 0, price: 2000 },
  { name: 'Contrôle', durationMinutes: 15, bufferMinutes: 0, price: 1000 },
  { name: 'Détartrage', durationMinutes: 45, bufferMinutes: 10, price: 5000 },
  { name: 'Plombage', durationMinutes: 45, bufferMinutes: 10, price: 4500 },
  { name: 'Extraction', durationMinutes: 60, bufferMinutes: 15, price: 3500 },
  { name: 'Blanchiment', durationMinutes: 60, bufferMinutes: 15, price: 18000 },
] as const;

const PATIENTS = 240;
/** How far back the demo clinic goes, so its statistics have two years to compare. */
const HISTORY_DAYS = 730;

const FIRST_NAMES = [
  'Amina',
  'Karim',
  'Sarah',
  'Yacine',
  'Nadia',
  'Omar',
  'Lina',
  'Mehdi',
  'Imane',
  'Sofiane',
  'Meriem',
  'Rachid',
  'Yasmine',
  'Walid',
  'Samira',
  'Bilal',
  'Leila',
  'Anis',
  'Khadidja',
  'Nassim',
  'Rania',
  'Hamza',
  'Feriel',
  'Riad',
  'Selma',
  'Amine',
  'Asma',
  'Farid',
  'Ines',
  'Djamel',
];
const LAST_NAMES = [
  'Belkacem',
  'Ziani',
  'Mansouri',
  'Boudiaf',
  'Cherif',
  'Kaci',
  'Haddad',
  'Benali',
  'Saadi',
  'Meziane',
  'Bouzid',
  'Hamidi',
  'Khelifi',
  'Larbi',
  'Rahmani',
  'Slimani',
  'Touati',
  'Benaissa',
  'Chaouch',
  'Djebbar',
  'Ferhat',
  'Guerfi',
  'Hadjadj',
  'Lounis',
  'Mebarki',
  'Nait',
  'Ouali',
  'Saidi',
  'Taleb',
  'Yahiaoui',
];
/** Why the patient comes back, and the treatment that answers it. */
const FOLLOW_UPS: [string, (typeof SERVICES)[number]['name']][] = [
  ['Contrôle après extraction', 'Contrôle'],
  ['Détartrage de contrôle 6 mois', 'Détartrage'],
  ['Vérifier la cicatrisation', 'Contrôle'],
  ['Suite du traitement de carie', 'Plombage'],
  ['Avis pour une couronne', 'Consultation'],
  ['Deuxième séance de blanchiment', 'Blanchiment'],
  ['Extraction de la dent de sagesse', 'Extraction'],
];

/** Sunday to Thursday, 09:00-12:30 and 14:00-18:00; Dr Saadi also Saturday mornings. */
function weeklyHours(saturday: boolean) {
  const days = [7, 1, 2, 3, 4];
  const slots = days.flatMap((weekday) => [
    { weekday, startMinute: 9 * 60, endMinute: 12 * 60 + 30 },
    { weekday, startMinute: 14 * 60, endMinute: 18 * 60 },
  ]);
  if (saturday)
    slots.push({ weekday: 6, startMinute: 9 * 60, endMinute: 13 * 60 });
  return slots;
}

export interface SeedSummary {
  organizationId: string;
  dentists: number;
  services: number;
  patients: number;
  /** Those around today. */
  appointments: number;
  /** Older ones, for the statistics. */
  pastAppointments: number;
  followUps: number;
  /** Requests in the CRM. */
  leads: number;
  /** Products in the stock. */
  products: number;
}

/**
 * Replaces the demo clinic (slug "demo") with fresh data around `now`:
 * 4 team members, 3 dentists, 6 services, 240 patients, a week of
 * appointments (3 days back, today and 3 days ahead), two years of older
 * ones, follow-ups, requests (CRM) and a stock.
 */
export async function seedDemo(
  prisma: PrismaClient,
  { now = new Date(), bcryptRounds = 10 } = {},
): Promise<SeedSummary> {
  const rng = random(20261221);
  await removeDemo(prisma);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, bcryptRounds);
  const org = await prisma.organization.create({
    data: {
      name: 'Cabinet Dentaire El Djazair (démo)',
      slug: DEMO_SLUG,
      timezone: DEMO_TIMEZONE,
      planId: 'clinique',
    },
  });
  const user = async (
    key: keyof typeof DEMO_USERS,
    role: 'OWNER' | 'DENTIST' | 'RECEPTIONIST',
  ) =>
    prisma.user.create({
      data: {
        ...DEMO_USERS[key],
        passwordHash,
        memberships: { create: { organizationId: org.id, role } },
      },
    });
  const owner = await user('owner', 'OWNER');
  const benaliUser = await user('benali', 'DENTIST');
  const saadiUser = await user('saadi', 'DENTIST');
  const reception = await user('reception', 'RECEPTIONIST');

  const dentists = [];
  await prisma.clinicHours.createMany({
    data: weeklyHours(false).map((h) => ({ ...h, organizationId: org.id })),
  });
  for (const [u, color, saturday] of [
    [owner, '#0d9488', false],
    [benaliUser, '#2563eb', false],
    [saadiUser, '#db2777', true],
  ] as const) {
    dentists.push(
      await prisma.dentist.create({
        data: {
          organizationId: org.id,
          displayName: u.name,
          color,
          createdAt: new Date(now.getTime() - HISTORY_DAYS * 86_400_000),
          userId: u.id,
          customHours: saturday,
          availabilities: {
            create: weeklyHours(saturday).map((h) => ({
              ...h,
              organizationId: org.id,
            })),
          },
        },
        include: { availabilities: true },
      }),
    );
  }

  const services = [];
  for (const s of SERVICES) {
    services.push(
      await prisma.service.create({ data: { ...s, organizationId: org.id } }),
    );
  }

  const today = zonedDate(now, DEMO_TIMEZONE);
  const patients = [];
  /** One in seven stopped coming some months ago: they are there to be brought back. */
  const leftOn = new Map<string, string>();
  for (let i = 0; i < PATIENTS; i++) {
    const firstName = FIRST_NAMES[i % FIRST_NAMES.length];
    const lastName = LAST_NAMES[(i * 7) % LAST_NAMES.length];
    const prefix = rng.pick(['05', '06', '07']);
    const phone = normalizePhone(
      `${prefix}${String(rng.int(10_000_000, 99_999_999))}`,
    );
    const withEmail = rng.chance(0.6);
    const year = rng.int(1955, 2016);
    const patient = await prisma.patient.create({
      data: {
        organizationId: org.id,
        firstName,
        lastName,
        phone,
        email: withEmail
          ? `${firstName}.${lastName}.${i}@example.com`.toLowerCase()
          : null,
        dateOfBirth: new Date(Date.UTC(year, rng.int(0, 11), rng.int(1, 28))),
        preferredChannel: rng.pick([
          'PHONE',
          'PHONE',
          'SMS',
          'WHATSAPP',
          'EMAIL',
        ] as const),
        notes: rng.chance(0.15)
          ? rng.pick([
              'Préfère les rendez-vous le matin',
              'Appeler après 17h',
              'Accompagné de sa mère',
            ])
          : null,
        createdAt: new Date(
          now.getTime() - rng.int(0, HISTORY_DAYS) * 86_400_000,
        ),
        recallOptOut: i % 49 === 3,
      },
    });
    patients.push(patient);
    if (i % 7 === 3)
      leftOn.set(patient.id, addDays(today, -190 - ((i * 13) % 240)));
  }
  const regulars = patients.filter((p) => !leftOn.has(p.id));

  // Two years of past visits: a clinic that slowly fills up.
  const history = [];
  for (let offset = -HISTORY_DAYS; offset < -3; offset++) {
    const date = addDays(today, offset);
    const weekday = isoWeekday(date);
    const midnight = zonedTimeToUtc(date, 0, DEMO_TIMEZONE);
    const clients = patients.filter(
      (p) => p.createdAt <= midnight && date < (leftOn.get(p.id) ?? '9999'),
    );
    if (clients.length === 0) continue;
    for (const dentist of dentists) {
      for (const block of dentist.availabilities) {
        if (block.weekday !== weekday) continue;
        let minute = block.startMinute;
        while (true) {
          const service = rng.pick(services);
          const end = minute + service.durationMinutes;
          if (end > block.endMinute) break;
          if (rng.chance(0.6 + (0.15 * offset) / HISTORY_DAYS)) {
            const startsAt = zonedTimeToUtc(date, minute, DEMO_TIMEZONE);
            const endsAt = zonedTimeToUtc(date, end, DEMO_TIMEZONE);
            const status = statusFor(startsAt, endsAt, now, rng);
            history.push({
              organizationId: org.id,
              patientId: rng.pick(clients).id,
              dentistId: dentist.id,
              serviceId: service.id,
              startsAt,
              endsAt,
              bufferMinutes: service.bufferMinutes,
              price: service.price,
              status,
              source: rng.chance(0.25 + (0.2 * offset) / HISTORY_DAYS)
                ? ('ONLINE' as const)
                : ('STAFF' as const),
              createdById: reception.id,
              createdAt: daysBefore(startsAt, rng.int(1, 15)),
              cancelledAt: status === 'CANCELLED' ? startsAt : null,
            });
            minute = end + service.bufferMinutes;
          } else {
            minute += 30;
          }
          minute = Math.ceil(minute / 15) * 15;
        }
      }
    }
  }
  await prisma.appointment.createMany({ data: history });

  // A week of appointments, packed per dentist without overlaps.
  const appointments: {
    id: string;
    patientId: string;
    dentistId: string;
    startsAt: Date;
    status: AppointmentStatus;
  }[] = [];
  for (let offset = -3; offset <= 3; offset++) {
    const date = addDays(today, offset);
    const weekday = isoWeekday(date);
    for (const dentist of dentists) {
      for (const block of dentist.availabilities.filter(
        (h) => h.weekday === weekday,
      )) {
        let minute = block.startMinute + rng.pick([0, 0, 15, 30]);
        while (true) {
          const service = rng.pick(services);
          const end = minute + service.durationMinutes;
          if (end > block.endMinute) break;
          if (rng.chance(0.72)) {
            const startsAt = zonedTimeToUtc(date, minute, DEMO_TIMEZONE);
            const endsAt = zonedTimeToUtc(date, end, DEMO_TIMEZONE);
            const status = statusFor(startsAt, endsAt, now, rng);
            const patient = rng.pick(regulars);
            const row = await prisma.appointment.create({
              data: {
                organizationId: org.id,
                patientId: patient.id,
                dentistId: dentist.id,
                serviceId: service.id,
                startsAt,
                endsAt,
                bufferMinutes: service.bufferMinutes,
                price: service.price,
                status,
                source: rng.chance(0.2) ? 'ONLINE' : 'STAFF',
                createdById: rng.chance(0.2) ? null : reception.id,
                createdAt: daysBefore(
                  startsAt < now ? startsAt : now,
                  rng.int(1, 12),
                ),
                ...(status === 'CANCELLED'
                  ? {
                      cancelledAt: new Date(startsAt.getTime() - 86_400_000),
                      cancellationReason: 'Le patient a appelé pour annuler',
                    }
                  : {}),
              },
            });
            appointments.push({
              id: row.id,
              patientId: patient.id,
              dentistId: dentist.id,
              startsAt,
              status,
            });
            await prisma.auditLog.create({
              data: {
                organizationId: org.id,
                actorType: 'SYSTEM',
                entityType: 'Appointment',
                entityId: row.id,
                action: 'created',
                after: {
                  startsAt: startsAt.toISOString(),
                  endsAt: endsAt.toISOString(),
                  dentistId: dentist.id,
                  status,
                },
              },
            });
            minute = end + service.bufferMinutes;
          } else {
            minute += 30;
          }
          // Start on a quarter hour, like the booking page.
          minute = Math.ceil(minute / 15) * 15;
        }
      }
    }
  }

  // Follow-ups: some due already, some upcoming, a few booked from the future visits.
  const future = appointments.filter(
    (a) =>
      a.startsAt > now && (a.status === 'PENDING' || a.status === 'CONFIRMED'),
  );
  const plan: { status: FollowUpStatus; dueOffset: number; range?: number }[] =
    [
      { status: 'PENDING', dueOffset: -6 },
      { status: 'PENDING', dueOffset: -2 },
      { status: 'PENDING', dueOffset: 0 },
      { status: 'PENDING', dueOffset: 0, range: 7 },
      { status: 'UNREACHABLE', dueOffset: -4 },
      { status: 'CONTACTED', dueOffset: -1 },
      { status: 'POSTPONED', dueOffset: 5 },
      { status: 'PENDING', dueOffset: 3 },
      { status: 'PENDING', dueOffset: 10, range: 10 },
      { status: 'PENDING', dueOffset: 30 },
      { status: 'PENDING', dueOffset: 60 },
      { status: 'BOOKED', dueOffset: -3 },
      { status: 'BOOKED', dueOffset: 1 },
      { status: 'COMPLETED', dueOffset: -20 },
      { status: 'CANCELLED', dueOffset: -15 },
    ];
  let followUps = 0;
  for (const [i, item] of plan.entries()) {
    const linked =
      item.status === 'BOOKED'
        ? future[i % Math.max(future.length, 1)]
        : undefined;
    if (item.status === 'BOOKED' && !linked) continue;
    const dentist = linked
      ? dentists.find((d) => d.id === linked.dentistId)!
      : rng.pick(dentists);
    const patientId =
      linked?.patientId ?? regulars[(i * 3 + 5) % regulars.length].id;
    const dueFrom = addDays(today, item.dueOffset);
    const [reason, treatment] = FOLLOW_UPS[i % FOLLOW_UPS.length];
    const called = ['UNREACHABLE', 'CONTACTED', 'POSTPONED', 'BOOKED'].includes(
      item.status,
    );
    await prisma.followUpTask.create({
      data: {
        organizationId: org.id,
        patientId,
        dentistId: dentist.id,
        serviceId: services.find((s) => s.name === treatment)!.id,
        kind: i === 7 ? 'REMINDER' : 'APPOINTMENT',
        reason,
        dueFrom: new Date(`${dueFrom}T00:00:00Z`),
        dueTo: item.range
          ? new Date(`${addDays(dueFrom, item.range)}T00:00:00Z`)
          : null,
        status: item.status,
        assignedToId: rng.chance(0.6) ? reception.id : null,
        appointmentId: linked?.id ?? null,
        contactAttempts: called ? rng.int(1, 3) : 0,
        lastContactedAt: called
          ? new Date(now.getTime() - rng.int(1, 3) * 86_400_000)
          : null,
        lastNote:
          item.status === 'UNREACHABLE'
            ? 'Pas de réponse, rappeler après 17h'
            : item.status === 'CONTACTED'
              ? 'Rappellera pour confirmer'
              : null,
        createdById: dentist.userId,
        createdAt: new Date(now.getTime() - rng.int(20, 120) * 86_400_000),
      },
    });
    followUps++;
  }

  const demo = {
    organizationId: org.id,
    userId: reception.id,
    services,
    today,
    now,
  };
  const leads = await seedCrm(prisma, { ...demo, rng });
  const products = await seedStock(prisma, demo);

  return {
    organizationId: org.id,
    dentists: dentists.length,
    services: services.length,
    patients: patients.length,
    appointments: appointments.length,
    pastAppointments: history.length,
    followUps,
    leads,
    products,
  };
}

const daysBefore = (date: Date, days: number) =>
  new Date(date.getTime() - days * 86_400_000);

function statusFor(
  startsAt: Date,
  endsAt: Date,
  now: Date,
  rng: Random,
): AppointmentStatus {
  if (endsAt <= now) {
    const r = rng.next();
    return r < 0.82 ? 'COMPLETED' : r < 0.92 ? 'NO_SHOW' : 'CANCELLED';
  }
  if (startsAt <= now) return 'IN_TREATMENT';
  if (startsAt.getTime() - now.getTime() < 45 * 60_000) return 'ARRIVED';
  const r = rng.next();
  return r < 0.55 ? 'CONFIRMED' : r < 0.95 ? 'PENDING' : 'CANCELLED';
}

/** Deletes the demo clinic and its users, children first. */
async function removeDemo(prisma: PrismaClient): Promise<void> {
  const org = await prisma.organization.findUnique({
    where: { slug: DEMO_SLUG },
  });
  if (org) {
    const where = { organizationId: org.id };
    await prisma.$transaction([
      prisma.notification.deleteMany({ where }),
      prisma.auditLog.deleteMany({ where }),
      prisma.followUpTask.deleteMany({ where }),
      prisma.appointment.deleteMany({ where }),
      prisma.organization.delete({ where: { id: org.id } }),
    ]);
  }
  await prisma.user.deleteMany({
    where: { email: { in: Object.values(DEMO_USERS).map((u) => u.email) } },
  });
}
