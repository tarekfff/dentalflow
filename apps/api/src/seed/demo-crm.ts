import type {
  InteractionKind,
  LeadSource,
  LeadStage,
  LostReason,
  Prisma,
  PrismaClient,
} from '@dentalflow/database';
import { addDays } from '@dentalflow/validation';
import type { Random } from './random';

const DAY_MS = 86_400_000;

interface Request {
  name: [string, string | null];
  source: LeadSource;
  treatment: string | null;
  stage: LeadStage;
  /** Days since it came in. */
  age: number;
  note?: string;
  /** Days until the next call. */
  next?: number;
  lost?: LostReason;
  log?: [InteractionKind, string | null][];
}

/** People who are not patients yet. */
const REQUESTS: Request[] = [
  {
    name: ['Nour', null],
    source: 'INSTAGRAM',
    treatment: 'Blanchiment',
    stage: 'NEW',
    age: 0,
    note: 'Demande le prix et la durée',
  },
  {
    name: ['Tarik', 'Mokrani'],
    source: 'PHONE',
    treatment: 'Extraction',
    stage: 'NEW',
    age: 0,
    note: 'Préfère un rendez-vous le matin',
  },
  {
    name: ['Lamia', null],
    source: 'FACEBOOK',
    treatment: 'Consultation',
    stage: 'NEW',
    age: 1,
  },
  {
    name: ['Hichem', 'Bendjelloul'],
    source: 'REFERRAL',
    treatment: 'Blanchiment',
    stage: 'CONTACTED',
    age: 4,
    next: 0,
    note: 'Envoyé par sa sœur, déjà patiente',
    log: [['CALL', 'Réfléchit, rappeler dans la semaine']],
  },
  {
    name: ['Wassila', null],
    source: 'WHATSAPP',
    treatment: 'Détartrage',
    stage: 'CONTACTED',
    age: 3,
    next: 2,
    log: [
      ['NO_ANSWER', null],
      ['WHATSAPP', 'Tarifs envoyés'],
    ],
  },
  {
    name: ['Reda', 'Amrani'],
    source: 'WALK_IN',
    treatment: null,
    stage: 'CONTACTED',
    age: 6,
    next: -1,
    note: 'Voudrait un avis pour toute la famille',
    log: [['CALL', 'Rappeler quand il a ses horaires']],
  },
  {
    name: ['Sihem', 'Ait Ali'],
    source: 'INSTAGRAM',
    treatment: 'Blanchiment',
    stage: 'LOST',
    age: 25,
    lost: 'PRICE',
    log: [['CALL', 'Trop cher pour le moment']],
  },
  {
    name: ['Adel', null],
    source: 'FACEBOOK',
    treatment: 'Consultation',
    stage: 'LOST',
    age: 40,
    lost: 'NO_ANSWER',
    log: [
      ['NO_ANSWER', null],
      ['NO_ANSWER', null],
      ['NO_ANSWER', null],
    ],
  },
  {
    name: ['Kenza', 'Bouaziz'],
    source: 'PHONE',
    treatment: 'Plombage',
    stage: 'LOST',
    age: 33,
    lost: 'ELSEWHERE',
  },
];

/** Where the requests that became a visit came from. */
const BOOKED_SOURCES: LeadSource[] = ['INSTAGRAM', 'PHONE', 'WHATSAPP'];
const WON_SOURCES: LeadSource[] = [
  'REFERRAL',
  'INSTAGRAM',
  'WHATSAPP',
  'REFERRAL',
  'PHONE',
  'FACEBOOK',
];

/** Requests in every stage, and patients called back over the last month. */
export async function seedCrm(
  prisma: PrismaClient,
  ctx: {
    organizationId: string;
    userId: string;
    services: { id: string; name: string }[];
    today: string;
    now: Date;
    rng: Random;
  },
): Promise<number> {
  const { organizationId, userId, services, today, now, rng } = ctx;
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);

  for (const [i, r] of REQUESTS.entries()) {
    const log = r.log ?? [];
    const createdAt = daysAgo(r.age + 0.05);
    const loggedAt = (n: number) =>
      new Date(
        createdAt.getTime() +
          ((n + 1) * (now.getTime() - createdAt.getTime())) / (log.length + 2),
      );
    await prisma.lead.create({
      data: {
        organizationId,
        firstName: r.name[0],
        lastName: r.name[1],
        phone: `+2135500001${String(i).padStart(2, '0')}`,
        source: r.source,
        stage: r.stage,
        serviceId: services.find((s) => s.name === r.treatment)?.id ?? null,
        note: r.note ?? null,
        nextActionOn:
          r.next === undefined
            ? null
            : new Date(`${addDays(today, r.next)}T00:00:00Z`),
        lostReason: r.lost ?? null,
        contactAttempts: log.length,
        lastContactedAt: log.length > 0 ? loggedAt(log.length - 1) : null,
        stageChangedAt: log.length > 0 ? loggedAt(0) : createdAt,
        createdById: userId,
        createdAt,
        interactions: {
          create: log.map(([kind, note], n) => ({
            organizationId,
            kind,
            note,
            createdById: userId,
            createdAt: loggedAt(n),
          })),
        },
      },
    });
  }

  // Requests that worked: their visit is in the calendar, or was last month.
  const visit = {
    include: { patient: true },
    distinct: ['patientId'],
  } satisfies Prisma.AppointmentFindManyArgs;
  const [coming, done] = await Promise.all([
    prisma.appointment.findMany({
      ...visit,
      where: {
        organizationId,
        startsAt: { gt: now },
        status: { in: ['PENDING', 'CONFIRMED'] },
        followUpTask: null,
      },
      orderBy: { startsAt: 'desc' },
      take: BOOKED_SOURCES.length,
    }),
    prisma.appointment.findMany({
      ...visit,
      where: {
        organizationId,
        startsAt: { gte: daysAgo(28), lt: now },
        status: 'COMPLETED',
      },
      orderBy: { startsAt: 'desc' },
      take: WON_SOURCES.length * 8,
    }),
  ]);
  // One request per name: namesakes would look like the same person again and again.
  const nameOf = ({ patient: p }: (typeof done)[number]) =>
    `${p.firstName} ${p.lastName}`;
  const names = new Set(coming.map(nameOf));
  const won = done
    .filter((a) => !names.has(nameOf(a)) && names.add(nameOf(a)))
    .filter((_, i) => i % 4 === 0)
    .slice(0, WON_SOURCES.length);
  const answered = [
    ...coming.map((a, i) => ({
      a,
      stage: 'BOOKED' as const,
      source: BOOKED_SOURCES[i],
    })),
    ...won.map((a, i) => ({
      a,
      stage: 'WON' as const,
      source: WON_SOURCES[i],
    })),
  ];
  for (const { a, stage, source } of answered) {
    const createdAt = new Date(
      Math.min(a.startsAt.getTime(), now.getTime()) - rng.int(2, 6) * DAY_MS,
    );
    await prisma.lead.create({
      data: {
        organizationId,
        patientId: a.patientId,
        firstName: a.patient.firstName,
        lastName: a.patient.lastName,
        phone: a.patient.phone,
        source,
        stage,
        serviceId: a.serviceId,
        appointmentId: a.id,
        stageChangedAt:
          stage === 'WON' ? a.endsAt : new Date(createdAt.getTime() + DAY_MS),
        createdById: userId,
        createdAt,
      },
    });
  }

  // Calls to patients who had stopped coming.
  const called = await prisma.patient.findMany({
    where: {
      organizationId,
      appointments: { some: { status: 'COMPLETED' } },
      followUpTasks: { none: {} },
    },
    orderBy: { createdAt: 'asc' },
    take: 60,
  });
  await prisma.interaction.createMany({
    data: called
      .filter((_, i) => i % 5 === 0)
      .map((patient, i) => ({
        organizationId,
        patientId: patient.id,
        kind: i % 3 === 0 ? ('WHATSAPP' as const) : ('CALL' as const),
        note: i % 3 === 0 ? null : 'Rappelé pour un contrôle',
        createdById: userId,
        createdAt: daysAgo(3 + i * 5),
      })),
  });
  return REQUESTS.length + answered.length;
}
