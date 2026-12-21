import request from 'supertest';
import type {
  AppointmentDto,
  AuthResponse,
  FreeSlotDto,
} from '@dentalflow/validation';
import {
  createTestApp,
  resetDatabase,
  signUpClinic,
  TestApp,
} from './utils/test-app';

// Africa/Algiers is UTC+1 all year. 2030-01-08 is a Tuesday.
const DAY = '2030-01-08';
/** Local Algiers time on DAY -> UTC ISO string. */
const at = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(2030, 0, 8, h - 1, m)).toISOString();
};

interface Clinic {
  owner: AuthResponse;
  dentistId: string;
  otherDentistId: string;
  serviceId: string;
  patientId: string;
}

describe('Appointments (e2e)', () => {
  let t: TestApp;
  let a: Clinic;
  const http = () => request(t.app.getHttpServer());
  const as = (session: AuthResponse, req: request.Test) =>
    req.auth(session.accessToken, { type: 'bearer' });

  async function setUpClinic(name: string, email: string): Promise<Clinic> {
    const owner = await signUpClinic(t, name, email);
    const dentist = async (displayName: string) => {
      const res = await as(
        owner,
        http().post('/dentists').send({ displayName, color: '#0d9488' }),
      ).expect(201);
      // 08:00-12:00 and 14:00-18:00 every day.
      await as(
        owner,
        http()
          .put(`/dentists/${res.body.id}/availability`)
          .send({
            slots: [1, 2, 3, 4, 5, 6, 7].flatMap((weekday) => [
              { weekday, startMinute: 480, endMinute: 720 },
              { weekday, startMinute: 840, endMinute: 1080 },
            ]),
          }),
      ).expect(200);
      return res.body.id as string;
    };
    const service = await as(
      owner,
      http()
        .post('/services')
        .send({ name: 'Détartrage', durationMinutes: 30, bufferMinutes: 10 }),
    ).expect(201);
    const patient = await as(
      owner,
      http()
        .post('/patients')
        .send({
          firstName: 'Amina',
          lastName: 'Belkacem',
          phone: '0555123456',
        }),
    ).expect(201);
    return {
      owner,
      dentistId: await dentist('Dr A'),
      otherDentistId: await dentist('Dr B'),
      serviceId: service.body.id,
      patientId: patient.body.id,
    };
  }

  const book = (c: Clinic, startsAt: string, dentistId = c.dentistId) =>
    as(
      c.owner,
      http().post('/appointments').send({
        patientId: c.patientId,
        dentistId,
        serviceId: c.serviceId,
        startsAt,
      }),
    );

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(t.prisma);
    a = await setUpClinic('Clinic A', 'owner@a.dz');
  });

  afterAll(async () => {
    await t.app.close();
  });

  describe('free slots', () => {
    it('lists free start times and hides the ones a booking blocks, buffer included', async () => {
      const slots = async () => {
        const res = await as(
          a.owner,
          http()
            .get('/appointments/free-slots')
            .query({
              serviceId: a.serviceId,
              dentistId: a.dentistId,
              date: DAY,
            }),
        ).expect(200);
        return (res.body as FreeSlotDto[]).map((s) => s.startsAt);
      };

      const before = await slots();
      expect(before[0]).toBe(at('08:00'));
      expect(before).toContain(at('11:30')); // ends 12:00, buffer may pass closing
      expect(before).not.toContain(at('11:45')); // would end after 12:00
      expect(before).toContain(at('14:00'));
      expect(before).toHaveLength(15 + 15);

      await book(a, at('09:00')).expect(201);
      const after = await slots();
      expect(after).toContain(at('08:15')); // 08:15-08:45 + 10 min buffer = 08:55
      expect(after).not.toContain(at('08:30')); // buffer would reach 09:10
      expect(after).not.toContain(at('09:00'));
      expect(after).not.toContain(at('09:30')); // busy until 09:40
      expect(after).toContain(at('09:45'));
    });

    it('returns every active dentist when none is given', async () => {
      const res = await as(
        a.owner,
        http()
          .get('/appointments/free-slots')
          .query({ serviceId: a.serviceId, date: DAY }),
      ).expect(200);
      const dentists = new Set(
        (res.body as FreeSlotDto[]).map((s) => s.dentistId),
      );
      expect(dentists).toEqual(new Set([a.dentistId, a.otherDentistId]));
    });
  });

  describe('booking', () => {
    it('books an appointment with times from the service', async () => {
      const res = await book(a, at('10:00')).expect(201);
      expect(res.body).toMatchObject({
        status: 'PENDING',
        startsAt: at('10:00'),
        endsAt: at('10:30'),
        bufferMinutes: 10,
        patient: { id: a.patientId, firstName: 'Amina' },
        dentist: { id: a.dentistId, displayName: 'Dr A' },
        service: { id: a.serviceId, name: 'Détartrage', durationMinutes: 30 },
      });
    });

    it('refuses times outside working hours and unknown references', async () => {
      await book(a, at('12:45')).expect(422); // lunch break
      await book(a, at('11:45')).expect(422); // would end after 12:00
      await as(
        a.owner,
        http()
          .post('/appointments')
          .send({
            patientId: a.patientId,
            dentistId: a.dentistId,
            serviceId: '00000000-0000-4000-8000-000000000000',
            startsAt: at('10:00'),
          }),
      ).expect(400);
      await as(
        a.owner,
        http().post('/appointments').send({ startsAt: 'tomorrow' }),
      ).expect(400);
    });

    it('blocks double booking, buffer included, per dentist', async () => {
      await book(a, at('10:00')).expect(201);
      const same = await book(a, at('10:00')).expect(409);
      expect(same.body.message).toBe(
        'This time is no longer free for this dentist',
      );
      await book(a, at('10:30')).expect(409); // inside the 10-minute buffer
      await book(a, at('09:45')).expect(409); // its own buffer reaches 10:25
      await book(a, at('10:40')).expect(201); // right after the buffer
      await book(a, at('10:00'), a.otherDentistId).expect(201); // other dentist
    });

    it('two people booking the same slot at once: one succeeds, one fails', async () => {
      const results = await Promise.all(
        Array.from({ length: 6 }, () => book(a, at('15:00'))),
      );
      const statuses = results.map((r) => r.status).sort((x, y) => x - y);
      expect(statuses).toEqual([201, 409, 409, 409, 409, 409]);
      const stored = await t.prisma.appointment.count({
        where: { status: { not: 'CANCELLED' } },
      });
      expect(stored).toBe(1);
    });

    it('the database itself refuses an overlap, even without the API', async () => {
      await book(a, at('10:00')).expect(201);
      const org = a.owner.user.organization.id;
      await expect(
        t.prisma.appointment.create({
          data: {
            organizationId: org,
            patientId: a.patientId,
            dentistId: a.dentistId,
            serviceId: a.serviceId,
            startsAt: new Date(at('10:15')),
            endsAt: new Date(at('10:45')),
          },
        }),
      ).rejects.toThrow();
      // A cancelled row does not count.
      await expect(
        t.prisma.appointment.create({
          data: {
            organizationId: org,
            patientId: a.patientId,
            dentistId: a.dentistId,
            serviceId: a.serviceId,
            startsAt: new Date(at('10:15')),
            endsAt: new Date(at('10:45')),
            status: 'CANCELLED',
          },
        }),
      ).resolves.toBeDefined();
    });
  });

  describe('move, cancel and status', () => {
    it('moves an appointment to a free time or another dentist', async () => {
      const appt = (await book(a, at('10:00')).expect(201))
        .body as AppointmentDto;
      await book(a, at('11:00')).expect(201);

      const moved = await as(
        a.owner,
        http()
          .patch(`/appointments/${appt.id}/move`)
          .send({ startsAt: at('14:30') }),
      ).expect(200);
      expect(moved.body).toMatchObject({
        startsAt: at('14:30'),
        endsAt: at('15:00'),
      });

      await as(
        a.owner,
        http()
          .patch(`/appointments/${appt.id}/move`)
          .send({ startsAt: at('11:15') }),
      ).expect(409);
      await as(
        a.owner,
        http()
          .patch(`/appointments/${appt.id}/move`)
          .send({ startsAt: at('11:00'), dentistId: a.otherDentistId }),
      ).expect(200);
    });

    it('cancelling frees the slot and closes the appointment', async () => {
      const appt = (await book(a, at('10:00')).expect(201))
        .body as AppointmentDto;
      const cancelled = await as(
        a.owner,
        http()
          .post(`/appointments/${appt.id}/cancel`)
          .send({ reason: 'Patient malade' }),
      ).expect(200);
      expect(cancelled.body).toMatchObject({
        status: 'CANCELLED',
        cancellationReason: 'Patient malade',
      });
      expect(cancelled.body.cancelledAt).toEqual(expect.any(String));

      await book(a, at('10:00')).expect(201);
      await as(
        a.owner,
        http().post(`/appointments/${appt.id}/cancel`).send({}),
      ).expect(409);
      await as(
        a.owner,
        http()
          .patch(`/appointments/${appt.id}/move`)
          .send({ startsAt: at('15:00') }),
      ).expect(409);
    });

    it('follows the status flow', async () => {
      const appt = (await book(a, at('10:00')).expect(201))
        .body as AppointmentDto;
      const set = (status: string) =>
        as(
          a.owner,
          http().patch(`/appointments/${appt.id}/status`).send({ status }),
        );

      for (const status of [
        'CONFIRMED',
        'ARRIVED',
        'IN_TREATMENT',
        'COMPLETED',
      ]) {
        const res = await set(status).expect(200);
        expect(res.body.status).toBe(status);
      }
      await set('CONFIRMED').expect(409);
      await set('CANCELLED').expect(400); // cancelling has its own endpoint
      await as(
        a.owner,
        http()
          .patch(`/appointments/${appt.id}/move`)
          .send({ startsAt: at('15:00') }),
      ).expect(409);
    });

    it('lists a range, hiding cancelled ones unless asked', async () => {
      const first = (await book(a, at('09:00')).expect(201))
        .body as AppointmentDto;
      await book(a, at('14:00')).expect(201);
      await as(
        a.owner,
        http().post(`/appointments/${first.id}/cancel`).send({}),
      ).expect(200);

      const list = (query: Record<string, string>) =>
        as(a.owner, http().get('/appointments').query(query)).expect(200);
      const morning = await list({
        from: at('08:00'),
        to: at('12:00'),
        includeCancelled: 'true',
      });
      expect((morning.body as AppointmentDto[]).map((x) => x.id)).toEqual([
        first.id,
      ]);
      const day = await list({ from: at('00:00'), to: at('23:59') });
      expect((day.body as AppointmentDto[]).map((x) => x.startsAt)).toEqual([
        at('14:00'),
      ]);
      const byPatient = await list({
        from: at('00:00'),
        to: at('23:59'),
        patientId: a.patientId,
        includeCancelled: 'true',
      });
      expect(byPatient.body).toHaveLength(2);
    });
  });

  describe('clinic isolation', () => {
    it("clinic B can't see, book with, move or cancel clinic A's appointments", async () => {
      const appt = (await book(a, at('10:00')).expect(201))
        .body as AppointmentDto;
      const b = await setUpClinic('Clinic B', 'owner@b.dz');

      const list = await as(
        b.owner,
        http()
          .get('/appointments')
          .query({ from: at('00:00'), to: at('23:59') }),
      ).expect(200);
      expect(list.body).toEqual([]);
      await as(b.owner, http().get(`/appointments/${appt.id}`)).expect(404);
      await as(
        b.owner,
        http()
          .patch(`/appointments/${appt.id}/move`)
          .send({ startsAt: at('15:00') }),
      ).expect(404);
      await as(
        b.owner,
        http().post(`/appointments/${appt.id}/cancel`).send({}),
      ).expect(404);
      await as(
        b.owner,
        http()
          .patch(`/appointments/${appt.id}/status`)
          .send({ status: 'CONFIRMED' }),
      ).expect(404);

      // Mixing clinic A's dentist, patient or service into B's booking fails.
      for (const mix of [
        { dentistId: a.dentistId },
        { patientId: a.patientId },
        { serviceId: a.serviceId },
      ]) {
        await as(
          b.owner,
          http()
            .post('/appointments')
            .send({
              patientId: b.patientId,
              dentistId: b.dentistId,
              serviceId: b.serviceId,
              startsAt: at('15:00'),
              ...mix,
            }),
        ).expect(400);
      }
      await as(
        b.owner,
        http()
          .get('/appointments/free-slots')
          .query({ serviceId: b.serviceId, dentistId: a.dentistId, date: DAY }),
      ).expect(404);

      const still = await as(
        a.owner,
        http().get(`/appointments/${appt.id}`),
      ).expect(200);
      expect(still.body).toMatchObject({
        status: 'PENDING',
        startsAt: at('10:00'),
      });
    });
  });
});
