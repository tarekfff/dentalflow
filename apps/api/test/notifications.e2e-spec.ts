import request from 'supertest';
import { Worker, type Job, type Queue } from 'bullmq';
import type {
  AppointmentDto,
  AppointmentHistoryDto,
  AuthResponse,
  PublicBookingCreatedDto,
} from '@dentalflow/validation';
import type { NotificationJobData } from '../src/modules/notifications/notification-jobs';
import { NotificationsProcessor } from '../src/modules/notifications/notifications.processor';
import { NotificationsQueue } from '../src/modules/notifications/notifications.queue';
import {
  createTestApp,
  resetDatabase,
  signUpClinic,
  TestApp,
} from './utils/test-app';

// Africa/Algiers is UTC+1. 2030-01-08 is a Tuesday.
const at = (hhmm: string, day = 8) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(2030, 0, day, h - 1, m)).toISOString();
};
const HOUR = 3_600_000;

describe('Notifications and audit log (e2e)', () => {
  let t: TestApp;
  let queue: Queue<NotificationJobData>;
  let processor: NotificationsProcessor;
  let owner: AuthResponse;
  let dentistId: string;
  let serviceId: string;
  let patientId: string;
  const http = () => request(t.app.getHttpServer());
  const as = (req: request.Test) =>
    req.auth(owner.accessToken, { type: 'bearer' });

  const book = (startsAt: string, patient = patientId) =>
    as(
      http()
        .post('/appointments')
        .send({ patientId: patient, dentistId, serviceId, startsAt }),
    );
  const jobIds = async () =>
    (await queue.getJobs(['waiting', 'delayed']))
      .map((j) => j.id!)
      .sort((a, b) => a.localeCompare(b));
  const job = async (id: string) =>
    (await queue.getJob(id)) as Job<NotificationJobData>;
  const run = async (id: string) => {
    const j = await job(id);
    return processor.process(j.id!, j.data);
  };

  beforeAll(async () => {
    t = await createTestApp();
    queue = t.app.get(NotificationsQueue).queue;
    processor = t.app.get(NotificationsProcessor);
  });

  beforeEach(async () => {
    await resetDatabase(t.prisma);
    await queue.obliterate({ force: true });
    t.mail.sent.length = 0;
    owner = await signUpClinic(t, 'Cabinet El Djazair', 'owner@a.dz');
    const dentist = await as(
      http()
        .post('/dentists')
        .send({ displayName: 'Dr Benali', color: '#2563eb' }),
    ).expect(201);
    dentistId = dentist.body.id;
    await as(
      http()
        .put(`/dentists/${dentistId}/availability`)
        .send({
          slots: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
            weekday,
            startMinute: 480,
            endMinute: 1080,
          })),
        }),
    ).expect(200);
    serviceId = (
      await as(
        http()
          .post('/services')
          .send({ name: 'Détartrage', durationMinutes: 30 }),
      ).expect(201)
    ).body.id;
    patientId = (
      await as(
        http().post('/patients').send({
          firstName: 'Amina',
          lastName: 'Belkacem',
          phone: '0555123456',
          email: 'amina@example.com',
        }),
      ).expect(201)
    ).body.id;
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('a booking queues a confirmation now and reminders 24 h and 2 h before, with unique ids', async () => {
    const appt = (await book(at('10:00')).expect(201)).body as AppointmentDto;
    const start = new Date(appt.startsAt).getTime();
    expect(await jobIds()).toEqual([
      `CONFIRMATION-${appt.id}-${start}`,
      `REMINDER_24H-${appt.id}-${start}`,
      `REMINDER_2H-${appt.id}-${start}`,
    ]);
    const r24 = await job(`REMINDER_24H-${appt.id}-${start}`);
    expect(r24.timestamp + r24.delay).toBeGreaterThan(
      start - 24 * HOUR - 60_000,
    );
    // The delay is worked out a moment before the job gets its timestamp.
    const lag = 1000;
    expect(r24.timestamp + r24.delay).toBeLessThanOrEqual(
      start - 24 * HOUR + lag,
    );
    const r2 = await job(`REMINDER_2H-${appt.id}-${start}`);
    expect(r2.timestamp + r2.delay).toBeLessThanOrEqual(
      start - 2 * HOUR + lag,
    );
    expect(r2.opts.attempts).toBe(4);

    // Queuing the same job again is a no-op.
    await t.app
      .get(NotificationsQueue)
      .booked({
        id: appt.id,
        organizationId: owner.user.organization.id,
        startsAt: new Date(appt.startsAt),
      });
    expect(await jobIds()).toHaveLength(3);
  });

  it('the worker sends in French, records the send, and never sends a job twice', async () => {
    const appt = (await book(at('10:00')).expect(201)).body as AppointmentDto;
    const id = `CONFIRMATION-${appt.id}-${new Date(appt.startsAt).getTime()}`;
    expect(await run(id)).toBe('sent');
    expect(await run(id)).toBe('duplicate');

    expect(t.mail.sent).toHaveLength(1);
    expect(t.mail.sent[0]).toMatchObject({
      to: 'amina@example.com',
      subject: 'Rendez-vous enregistré · Cabinet El Djazair',
    });
    expect(t.mail.sent[0].text).toContain('mardi 8 janvier 2030 à 10:00');
    expect(t.mail.sent[0].text).toContain('Dr Benali');

    const rows = await t.prisma.notification.findMany();
    expect(rows).toMatchObject([
      {
        kind: 'CONFIRMATION',
        status: 'SENT',
        jobId: id,
        recipient: 'amina@example.com',
      },
    ]);
  });

  it('moving replaces the reminders; a stale reminder is skipped after re-checking', async () => {
    const appt = (await book(at('10:00')).expect(201)).body as AppointmentDto;
    const oldStart = new Date(appt.startsAt).getTime();
    const stale = await job(`REMINDER_24H-${appt.id}-${oldStart}`);
    const staleData = { ...stale.data };

    await as(
      http()
        .patch(`/appointments/${appt.id}/move`)
        .send({ startsAt: at('15:00') }),
    ).expect(200);
    const newStart = new Date(at('15:00')).getTime();
    expect(await jobIds()).toEqual([
      `CONFIRMATION-${appt.id}-${oldStart}`,
      `REMINDER_24H-${appt.id}-${newStart}`,
      `REMINDER_2H-${appt.id}-${newStart}`,
      `RESCHEDULED-${appt.id}-${newStart}`,
    ]);

    // A reminder that was already running when the visit moved.
    expect(await processor.process('stale-job', staleData)).toBe('skipped');
    expect(
      await t.prisma.notification.findUnique({ where: { jobId: 'stale-job' } }),
    ).toMatchObject({
      status: 'SKIPPED',
      detail: 'appointment was moved',
    });
    expect(await run(`RESCHEDULED-${appt.id}-${newStart}`)).toBe('sent');
    expect(t.mail.sent.map((m) => m.subject)).toEqual([
      'Rendez-vous déplacé · Cabinet El Djazair',
    ]);
    expect(t.mail.sent[0].text).toContain('à 15:00');
  });

  it('cancelling removes the reminders and sends a cancellation; reminders for it are skipped', async () => {
    const appt = (await book(at('10:00')).expect(201)).body as AppointmentDto;
    const start = new Date(appt.startsAt).getTime();
    const reminder = { ...(await job(`REMINDER_2H-${appt.id}-${start}`)).data };
    await as(http().post(`/appointments/${appt.id}/cancel`).send({})).expect(
      200,
    );

    expect(await jobIds()).toEqual([
      `CANCELLATION-${appt.id}`,
      `CONFIRMATION-${appt.id}-${start}`,
    ]);
    expect(await run(`CONFIRMATION-${appt.id}-${start}`)).toBe('skipped');
    expect(await processor.process('late-reminder', reminder)).toBe('skipped');
    expect(await run(`CANCELLATION-${appt.id}`)).toBe('sent');
    expect(t.mail.sent.map((m) => m.subject)).toEqual([
      'Rendez-vous annulé · Cabinet El Djazair',
    ]);
  });

  it('skips patients without an email', async () => {
    const other = await as(
      http()
        .post('/patients')
        .send({ firstName: 'Karim', lastName: 'Ziani', phone: '0770112233' }),
    ).expect(201);
    const appt = (await book(at('11:00'), other.body.id).expect(201))
      .body as AppointmentDto;
    expect(
      await run(`CONFIRMATION-${appt.id}-${new Date(appt.startsAt).getTime()}`),
    ).toBe('skipped');
    expect(t.mail.sent).toHaveLength(0);
    expect((await t.prisma.notification.findFirst())?.detail).toBe(
      'patient has no email',
    );
  });

  it('online bookings get the manage link in the confirmation email', async () => {
    const res = await http()
      .post(`/public/clinics/${owner.user.organization.slug}/bookings`)
      .send({
        serviceId,
        dentistId,
        startsAt: at('09:00'),
        firstName: 'Nadia',
        lastName: 'Cherif',
        phone: '0555667788',
        email: 'nadia@example.com',
      })
      .expect(201);
    const { manageToken } = res.body as PublicBookingCreatedDto;
    const appt = await t.prisma.appointment.findFirstOrThrow({
      where: { source: 'ONLINE' },
    });
    expect(
      await run(`CONFIRMATION-${appt.id}-${appt.startsAt.getTime()}`),
    ).toBe('sent');
    expect(t.mail.sent[0].text).toContain(`/rdv/${manageToken}`);

    // Reminders don't carry the secret.
    const reminder = await job(
      `REMINDER_24H-${appt.id}-${appt.startsAt.getTime()}`,
    );
    expect(reminder.data.manageToken).toBeUndefined();
  });

  it('records who changed what in the audit log', async () => {
    const appt = (await book(at('10:00')).expect(201)).body as AppointmentDto;
    await as(
      http()
        .patch(`/appointments/${appt.id}/move`)
        .send({ startsAt: at('10:30') }),
    ).expect(200);
    await as(
      http()
        .patch(`/appointments/${appt.id}/status`)
        .send({ status: 'CONFIRMED' }),
    ).expect(200);
    await as(
      http().post(`/appointments/${appt.id}/cancel`).send({ reason: 'Malade' }),
    ).expect(200);

    const res = await as(http().get(`/appointments/${appt.id}/history`)).expect(
      200,
    );
    const history = res.body as AppointmentHistoryDto;
    expect(history.changes.map((c) => c.action)).toEqual([
      'created',
      'moved',
      'status_changed',
      'cancelled',
    ]);
    expect(
      history.changes.every(
        (c) =>
          c.actorType === 'USER' &&
          c.actorName === 'Owner of Cabinet El Djazair',
      ),
    ).toBe(true);
    expect(history.changes[1]).toMatchObject({
      before: { startsAt: at('10:00') },
      after: { startsAt: at('10:30') },
    });
    expect(history.changes[3].after).toMatchObject({
      status: 'CANCELLED',
      reason: 'Malade',
    });

    // Another clinic can't read it.
    const other = await signUpClinic(t, 'Autre cabinet', 'owner@b.dz');
    await http()
      .get(`/appointments/${appt.id}/history`)
      .auth(other.accessToken, { type: 'bearer' })
      .expect(404);
  });

  it('online changes are logged as the patient', async () => {
    const res = await http()
      .post(`/public/clinics/${owner.user.organization.slug}/bookings`)
      .send({
        serviceId,
        dentistId,
        startsAt: at('09:00'),
        firstName: 'Nadia',
        lastName: 'Cherif',
        phone: '0555667788',
      })
      .expect(201);
    await http()
      .post(`/public/bookings/${res.body.manageToken}/cancel`)
      .expect(200);
    const logs = await t.prisma.auditLog.findMany({
      orderBy: { createdAt: 'asc' },
    });
    expect(logs.map((l) => [l.action, l.actorType, l.actorUserId])).toEqual([
      ['created', 'PATIENT', null],
      ['cancelled', 'PATIENT', null],
    ]);
  });

  it('a real BullMQ worker picks up and sends the confirmation', async () => {
    const worker = new Worker<NotificationJobData>(
      'notifications',
      (j) => processor.process(j.id!, j.data),
      {
        connection: { url: process.env.REDIS_URL!, maxRetriesPerRequest: null },
        prefix: 'dentalflow-test',
      },
    );
    try {
      const appt = (await book(at('10:00')).expect(201)).body as AppointmentDto;
      const jobId = `CONFIRMATION-${appt.id}-${new Date(appt.startsAt).getTime()}`;
      const deadline = Date.now() + 10_000;
      while (
        Date.now() < deadline &&
        !(await t.prisma.notification.findUnique({ where: { jobId } }))
      ) {
        await new Promise((r) => setTimeout(r, 100));
      }
      expect(
        await t.prisma.notification.findUnique({ where: { jobId } }),
      ).toMatchObject({ status: 'SENT' });
      expect(t.mail.sent).toHaveLength(1);
      // The reminders stay delayed.
      expect(await queue.getDelayedCount()).toBe(2);
    } finally {
      await worker.close();
    }
  });
});
