import request from 'supertest';
import { Worker } from 'bullmq';
import type {
  AppointmentDto,
  AppointmentHistoryDto,
  AuthResponse,
  PublicBookingCreatedDto,
  WhatsappLinkDto,
  WhatsappStatusDto,
} from '@dentalflow/validation';
import { NotificationsProcessor } from '../src/modules/notifications/notifications.processor';
import { NotificationsQueue } from '../src/modules/notifications/notifications.queue';
import {
  HOLD_MS,
  WhatsappProcessor,
} from '../src/modules/whatsapp/whatsapp.processor';
import { WhatsappQueue } from '../src/modules/whatsapp/whatsapp.queue';
import { WhatsappWorker } from '../src/modules/whatsapp/whatsapp.worker';
import { WhatsappService } from '../src/modules/whatsapp/whatsapp.service';
import { FakeOpenWa } from './utils/fake-openwa';
import {
  addMember,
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

describe('WhatsApp (e2e)', () => {
  const gateway = new FakeOpenWa();
  let t: TestApp;
  let queue: WhatsappQueue;
  let service: WhatsappService;
  let owner: AuthResponse;
  let dentistId: string;
  let serviceId: string;
  let patientId: string;
  const http = () => request(t.app.getHttpServer());
  const as = (req: request.Test, who = owner) =>
    req.auth(who.accessToken, { type: 'bearer' });
  const orgId = () => owner.user.organization.id;
  const sessionName = () => `clinic-${orgId()}`;

  const status = async () =>
    (await as(http().get('/whatsapp')).expect(200)).body as WhatsappStatusDto;
  const link = async () =>
    (await as(http().get('/whatsapp/link')).expect(200))
      .body as WhatsappLinkDto;
  /** `connect` starts the session without waiting for it. */
  const until = async (check: () => boolean) => {
    for (let i = 0; i < 100 && !check(); i++)
      await new Promise((done) => setTimeout(done, 20));
    expect(check()).toBe(true);
  };
  const scan = () =>
    gateway.set(sessionName(), {
      status: 'ready',
      phone: '213555000111',
      pushName: 'Cabinet',
      engineLoaded: true,
    });
  const connect = async () => {
    await as(http().post('/whatsapp/connect')).expect(200);
    await until(() => gateway.byName(sessionName())?.status === 'qr_ready');
    scan();
    expect((await link()).state).toBe('CONNECTED');
  };
  const book = async (startsAt = at('10:00'), patient = patientId) =>
    (
      await as(
        http()
          .post('/appointments')
          .send({ patientId: patient, dentistId, serviceId, startsAt }),
      ).expect(201)
    ).body as AppointmentDto;
  /** Runs a planned notification, then its WhatsApp message. */
  const run = async (id: string) => {
    const job = (await t.app.get(NotificationsQueue).queue.getJob(id))!;
    return t.app.get(NotificationsProcessor).process(id, job.data);
  };
  const runWhatsapp = async (id: string) => {
    const job = (await queue.queue.getJob(`WA-${id}`))!;
    return t.app.get(WhatsappProcessor).process(job.id!, job.data);
  };
  const confirmation = (a: { id: string; startsAt: string }) =>
    `CONFIRMATION-${a.id}-${new Date(a.startsAt).getTime()}`;
  const rowOf = (id: string) =>
    t.prisma.notification.findUnique({ where: { jobId: `WA-${id}` } });

  beforeAll(async () => {
    process.env.OPENWA_URL = await gateway.listen();
    process.env.OPENWA_API_KEY = gateway.apiKey;
    t = await createTestApp();
    queue = t.app.get(WhatsappQueue);
    service = t.app.get(WhatsappService);
  });

  beforeEach(async () => {
    gateway.reset();
    await resetDatabase(t.prisma);
    await t.app.get(NotificationsQueue).queue.obliterate({ force: true });
    await queue.queue.obliterate({ force: true });
    t.mail.sent.length = 0;
    owner = await signUpClinic(t, 'Cabinet El Djazair', 'owner@a.dz');
    const post = async (path: string, body: object) =>
      (await as(http().post(path).send(body)).expect(201)).body.id as string;
    dentistId = await post('/dentists', {
      displayName: 'Dr Benali',
      color: '#2563eb',
    });
    await as(
      http()
        .put(`/dentists/${dentistId}/availability`)
        .send({
          slots: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
            weekday,
            startMinute: 0,
            endMinute: 1440,
          })),
        }),
    ).expect(200);
    serviceId = await post('/services', {
      name: 'Détartrage',
      durationMinutes: 30,
    });
    patientId = await post('/patients', {
      firstName: 'Amina',
      lastName: 'Belkacem',
      phone: '0555123456',
      preferredChannel: 'WHATSAPP',
    });
  });

  afterAll(async () => {
    await t.app.close();
    await gateway.close();
  });

  describe('linking', () => {
    it('shows a QR code, then the linked number', async () => {
      expect(await status()).toMatchObject({ available: true, state: 'OFF' });
      const started = await as(http().post('/whatsapp/connect')).expect(200);
      expect(started.body.state).toBe('LINKING');
      await until(() => gateway.byName(sessionName())?.status === 'qr_ready');

      const waiting = await link();
      expect(waiting.state).toBe('LINKING');
      expect(waiting.qrCode).toMatch(/^data:image\//);

      scan();
      expect(await link()).toMatchObject({
        state: 'CONNECTED',
        phone: '+213555000111',
        displayName: 'Cabinet',
        qrCode: null,
      });
    });

    it('gives a code for a phone number', async () => {
      await as(
        http().post('/whatsapp/pairing-code').send({ phone: '0555000111' }),
      ).expect(400);
      await as(http().post('/whatsapp/connect')).expect(200);
      await until(() => gateway.byName(sessionName())?.status === 'qr_ready');
      const res = await as(
        http().post('/whatsapp/pairing-code').send({ phone: '0555 00 01 11' }),
      ).expect(200);
      expect(res.body).toEqual({ code: 'ABCD1234' });
      await as(
        http().post('/whatsapp/pairing-code').send({ phone: 'abc' }),
      ).expect(400);
    });

    it('only the owner can link; each clinic has its own session', async () => {
      const desk = await addMember(t, owner, 'desk@a.dz', 'RECEPTIONIST');
      await as(http().get('/whatsapp'), desk).expect(200);
      await as(http().get('/whatsapp/link'), desk).expect(403);
      for (const path of ['connect', 'pairing-code', 'cancel', 'disconnect'])
        await as(http().post(`/whatsapp/${path}`), desk).expect(403);
      await http().get('/whatsapp').expect(401);

      await connect();
      const other = await signUpClinic(t, 'Autre cabinet', 'owner@b.dz');
      const res = await as(http().get('/whatsapp'), other).expect(200);
      expect(res.body).toMatchObject({ state: 'OFF', phone: null });
      await as(http().post('/whatsapp/disconnect'), other).expect(200);
      expect((await status()).state).toBe('CONNECTED');
    });

    it('answers 503 when the gateway is down, and the rest keeps working', async () => {
      gateway.down = true;
      await as(http().post('/whatsapp/connect')).expect(503);
      expect((await status()).state).toBe('OFF');
      await book();
    });

    it('stops a try that nobody finishes', async () => {
      await as(http().post('/whatsapp/connect')).expect(200);
      await until(() => gateway.byName(sessionName())?.status === 'qr_ready');
      await t.prisma.whatsappConnection.updateMany({
        data: { linkingSince: new Date(Date.now() - 11 * 60_000) },
      });
      await service.sync();
      expect((await status()).state).toBe('OFF');
      await until(() => !gateway.byName(sessionName())!.engineLoaded);
      expect(t.mail.sent).toHaveLength(0);
    });

    it('disconnecting unlinks the phone and drops what waited', async () => {
      await connect();
      const appt = await book();
      await run(confirmation(appt));
      expect((await status()).waiting).toBe(1);
      const res = await as(http().post('/whatsapp/disconnect')).expect(200);
      expect(res.body).toMatchObject({ state: 'OFF', waiting: 0 });
      expect(gateway.sessions.size).toBe(0);
      expect(await rowOf(confirmation(appt))).toMatchObject({
        status: 'SKIPPED',
        detail: 'clinic turned WhatsApp off',
      });
    });
  });

  describe('sending', () => {
    it('sends to a patient who prefers WhatsApp, once', async () => {
      await connect();
      const appt = await book();
      const id = confirmation(appt);
      expect(await run(id)).toBe('whatsapp');
      expect(await run(id)).toBe('whatsapp');
      expect(await runWhatsapp(id)).toBe('sent');
      expect(await runWhatsapp(id)).toBe('duplicate');

      expect(t.mail.sent).toHaveLength(0);
      expect(gateway.sent).toHaveLength(1);
      expect(gateway.sent[0]).toMatchObject({
        chatId: '213555123456@c.us',
        key: `WA-${id}`,
      });
      expect(gateway.sent[0].text).toContain('*Cabinet El Djazair*');
      expect(gateway.sent[0].text).toContain('mardi 8 janvier 2030 à 10:00');

      const history = (
        await as(http().get(`/appointments/${appt.id}/history`)).expect(200)
      ).body as AppointmentHistoryDto;
      expect(history.notifications).toMatchObject([
        { kind: 'CONFIRMATION', channel: 'WHATSAPP', status: 'SENT' },
      ]);
    });

    it('sends all five kinds', async () => {
      await connect();
      const soon = new Date(Date.now() + 3 * 24 * HOUR);
      soon.setUTCMinutes(0, 0, 0);
      const appt = await book(soon.toISOString());
      const ms = soon.getTime();
      const later = new Date(ms + HOUR);
      for (const kind of ['CONFIRMATION', 'REMINDER_24H', 'REMINDER_2H']) {
        await run(`${kind}-${appt.id}-${ms}`);
        expect(await runWhatsapp(`${kind}-${appt.id}-${ms}`)).toBe('sent');
      }
      await as(
        http()
          .patch(`/appointments/${appt.id}/move`)
          .send({ startsAt: later.toISOString() }),
      ).expect(200);
      const moved = `RESCHEDULED-${appt.id}-${later.getTime()}`;
      await run(moved);
      expect(await runWhatsapp(moved)).toBe('sent');
      await as(http().post(`/appointments/${appt.id}/cancel`).send({})).expect(
        200,
      );
      await run(`CANCELLATION-${appt.id}`);
      expect(await runWhatsapp(`CANCELLATION-${appt.id}`)).toBe('sent');
      expect(gateway.sent.map((m) => m.text.split('\n')[3])).toEqual([
        'Votre rendez-vous est bien enregistré.',
        'Nous vous rappelons votre rendez-vous.',
        'Nous vous rappelons votre rendez-vous.',
        'Votre rendez-vous a été déplacé. Voici le nouvel horaire.',
        'Votre rendez-vous a été annulé.',
      ]);
    });

    it('online: e-mail, WhatsApp or both, by what the patient filled in', async () => {
      await connect();
      const slug = owner.user.organization.slug;
      const page = await http().get(`/public/clinics/${slug}`).expect(200);
      expect(page.body.whatsapp).toBe(true);
      const online = async (startsAt: string, contact: object) => {
        const res = await http()
          .post(`/public/clinics/${slug}/bookings`)
          .send({
            serviceId,
            dentistId,
            startsAt,
            firstName: 'Nadia',
            lastName: 'Cherif',
            ...contact,
          })
          .expect(201);
        const appt = await t.prisma.appointment.findFirstOrThrow({
          where: { startsAt: new Date(startsAt) },
        });
        const id = confirmation({ id: appt.id, startsAt });
        return { id, token: (res.body as PublicBookingCreatedDto).manageToken };
      };
      const both = await online(at('09:00'), {
        phone: '0661000001',
        email: 'nadia@example.com',
        whatsappPhone: '0770112233',
      });
      expect(await run(both.id)).toBe('sent');
      expect(await runWhatsapp(both.id)).toBe('sent');
      expect(t.mail.sent).toHaveLength(1);
      expect(gateway.sent[0].chatId).toBe('213770112233@c.us');
      expect(gateway.sent[0].text).toContain(`/rdv/${both.token}`);

      const mailOnly = await online(at('11:00'), {
        phone: '0661000002',
        email: 'x@example.com',
      });
      expect(await run(mailOnly.id)).toBe('sent');
      expect(await rowOf(mailOnly.id)).toBeNull();

      // Turned off again before the message left.
      const off = await online(at('12:00'), {
        phone: '0661000003',
        whatsappPhone: '0661000003',
      });
      expect(await run(off.id)).toBe('whatsapp');
      await http()
        .post(`/public/bookings/${off.token}/whatsapp`)
        .send({ whatsappPhone: null })
        .expect(200);
      expect(await runWhatsapp(off.id)).toBe('skipped');
      expect(gateway.sent).toHaveLength(1);
    });

    it('without a linked WhatsApp nothing waits and e-mails still leave', async () => {
      await as(
        http()
          .patch(`/patients/${patientId}`)
          .send({ email: 'amina@example.com' }),
      ).expect(200);
      const appt = await book();
      expect(await run(confirmation(appt))).toBe('sent');
      expect(await rowOf(confirmation(appt))).toMatchObject({
        status: 'SKIPPED',
        detail: 'clinic has no WhatsApp',
      });
      expect(await queue.queue.getJob(`WA-${confirmation(appt)}`)).toBeFalsy();
    });

    it('records a number that is not on WhatsApp', async () => {
      await connect();
      gateway.notOnWhatsapp.add('213555123456');
      const appt = await book();
      await run(confirmation(appt));
      expect(await runWhatsapp(confirmation(appt))).toBe('failed');
      expect(await rowOf(confirmation(appt))).toMatchObject({
        status: 'FAILED',
        detail: 'number is not on WhatsApp',
      });
    });

    it('waits as long as a sending limit asks, and never repeats an unsure send', async () => {
      await connect();
      const appt = await book();
      const id = confirmation(appt);
      await run(id);
      gateway.nextSends.push(
        {
          status: 429,
          body: { code: 'SEND_PACING_LIMITED', retryAfterSeconds: 3600 },
        },
        { status: 409, body: { code: 'IDEMPOTENCY_OUTCOME_UNKNOWN' } },
      );
      expect(await runWhatsapp(id)).toEqual({ holdMs: HOUR });
      expect(await rowOf(id)).toMatchObject({ status: 'QUEUED' });
      expect(await runWhatsapp(id)).toBe('failed');
      expect(await rowOf(id)).toMatchObject({
        status: 'FAILED',
        detail: 'delivery is not known',
      });
      expect(await runWhatsapp(id)).toBe('duplicate');
    });
  });

  describe('outages', () => {
    /** The phone ended the link: OpenWA shows a new QR code. */
    const lose = async () => {
      gateway.set(sessionName(), { status: 'qr_ready', phone: null });
      await service.sync();
    };

    it('an ended link: messages wait, the owner gets one e-mail, linking again sends them', async () => {
      await connect();
      await lose();
      await service.sync();
      expect((await status()).state).toBe('LOST');
      expect(t.mail.sent.map((m) => [m.to, m.subject])).toEqual([
        ['owner@a.dz', 'WhatsApp est déconnecté · Cabinet El Djazair'],
      ]);

      const first = await book(at('10:00'));
      const second = await book(at('11:00'));
      for (const a of [first, second]) {
        await run(confirmation(a));
        expect(await runWhatsapp(confirmation(a))).toEqual({ holdMs: HOLD_MS });
        // What the worker does with a hold.
        const job = (await queue.queue.getJob(`WA-${confirmation(a)}`))!;
        await job.changeDelay(HOLD_MS).catch(() => undefined);
      }
      expect((await status()).waiting).toBe(2);

      // Giving up on a new link loses nothing.
      await as(http().post('/whatsapp/connect')).expect(200);
      const cancelled = await as(http().post('/whatsapp/cancel')).expect(200);
      expect(cancelled.body).toMatchObject({ state: 'LOST', waiting: 2 });
      await until(() => !gateway.byName(sessionName())!.engineLoaded);

      await connect();
      for (const a of [first, second])
        expect(await runWhatsapp(confirmation(a))).toBe('sent');
      expect(gateway.sent).toHaveLength(2);
      expect((await status()).waiting).toBe(0);
    });

    it('a short drop comes back alone, without an e-mail', async () => {
      await connect();
      gateway.set(sessionName(), {
        status: 'disconnected',
        engineLoaded: false,
      });
      await service.sync();
      expect((await status()).state).toBe('RECONNECTING');
      await until(() => gateway.byName(sessionName())?.status === 'ready');
      await service.sync();
      expect((await status()).state).toBe('CONNECTED');
      expect(t.mail.sent).toHaveLength(0);
    });

    it('a gateway that is down holds messages and blocks nothing', async () => {
      await connect();
      gateway.down = true;
      const appt = await book();
      await run(confirmation(appt));
      expect(await runWhatsapp(confirmation(appt))).toEqual({
        holdMs: HOLD_MS,
      });
      await service.sync();
      expect((await status()).state).toBe('RECONNECTING');
      gateway.down = false;
      await service.sync();
      expect((await status()).state).toBe('CONNECTED');
      expect(await runWhatsapp(confirmation(appt))).toBe('sent');
    });

    it('a message that waited too long is dropped', async () => {
      await connect();
      const appt = await book();
      const id = confirmation(appt);
      await run(id);
      await as(
        http()
          .patch(`/appointments/${appt.id}/move`)
          .send({ startsAt: at('15:00') }),
      ).expect(200);
      expect(await runWhatsapp(id)).toBe('skipped');
      expect(gateway.sent).toHaveLength(0);
    });

    it('puts back messages lost with Redis', async () => {
      await connect();
      const appt = await book();
      const id = confirmation(appt);
      await run(id);
      await queue.queue.obliterate({ force: true });
      await t.prisma.notification.updateMany({
        data: { createdAt: new Date(Date.now() - HOUR) },
      });
      await service.sync();
      expect(await runWhatsapp(id)).toBe('sent');
    });
  });

  it('the worker keeps a held message and sends it after the release', async () => {
    await connect();
    await t.prisma.whatsappConnection.updateMany({ data: { state: 'LOST' } });
    const appt = await book();
    const id = confirmation(appt);
    await run(id);
    const worker = new Worker(
      'whatsapp',
      (job, token) => t.app.get(WhatsappWorker).handle(job, token),
      {
        connection: { url: process.env.REDIS_URL!, maxRetriesPerRequest: null },
        prefix: process.env.BULLMQ_PREFIX,
      },
    );
    try {
      let held = false;
      for (let i = 0; i < 100 && !held; i++) {
        await new Promise((done) => setTimeout(done, 50));
        held = await (await queue.queue.getJob(`WA-${id}`))!.isDelayed();
      }
      expect(held).toBe(true);
      expect((await queue.queue.getJob(`WA-${id}`))!.attemptsMade).toBe(0);
      expect(gateway.sent).toHaveLength(0);

      await service.sync();
      await until(() => gateway.sent.length === 1);
    } finally {
      await worker.close();
    }
  });
});
