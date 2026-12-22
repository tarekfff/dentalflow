import request from 'supertest';
import type {
  AppointmentDto,
  AuthResponse,
  FollowUpDto,
} from '@dentalflow/validation';
import {
  addMember,
  createTestApp,
  resetDatabase,
  signUpClinic,
  TestApp,
} from './utils/test-app';

// 2030-01-08 10:00 in Algiers (UTC+1).
const STARTS_AT = new Date(Date.UTC(2030, 0, 8, 9, 0)).toISOString();

interface Clinic {
  owner: AuthResponse;
  dentistUser: AuthResponse;
  receptionist: AuthResponse;
  dentistId: string;
  serviceId: string;
  patientId: string;
}

describe('Follow-ups (e2e)', () => {
  let t: TestApp;
  let a: Clinic;
  const http = () => request(t.app.getHttpServer());
  const as = (session: AuthResponse, req: request.Test) =>
    req.auth(session.accessToken, { type: 'bearer' });

  async function setUpClinic(name: string, domain: string): Promise<Clinic> {
    const owner = await signUpClinic(t, name, `owner@${domain}`);
    // Accepting a DENTIST invitation creates the dentist profile.
    const dentistUser = await addMember(
      t,
      owner,
      `dr@${domain}`,
      'DENTIST',
      'Dr Benali',
    );
    const receptionist = await addMember(
      t,
      owner,
      `desk@${domain}`,
      'RECEPTIONIST',
    );
    const dentists = await as(owner, http().get('/dentists')).expect(200);
    const dentistId = dentists.body[0].id as string;
    await as(
      owner,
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
    const service = await as(
      owner,
      http().post('/services').send({ name: 'Contrôle', durationMinutes: 30 }),
    ).expect(201);
    const patient = await as(
      owner,
      http()
        .post('/patients')
        .send({
          firstName: 'Sarah',
          lastName: 'Mansouri',
          phone: '0661987654',
        }),
    ).expect(201);
    return {
      owner,
      dentistUser,
      receptionist,
      dentistId,
      serviceId: service.body.id,
      patientId: patient.body.id,
    };
  }

  const createFollowUp = (c: Clinic, body: Record<string, unknown> = {}) =>
    as(
      c.dentistUser,
      http()
        .post('/follow-ups')
        .send({
          patientId: c.patientId,
          reason: 'Contrôle après détartrage',
          dueFrom: '2030-01-06',
          dueTo: '2030-01-12',
          serviceId: c.serviceId,
          ...body,
        }),
    );

  const book = (c: Clinic, followUpTaskId?: string, startsAt = STARTS_AT) =>
    as(
      c.receptionist,
      http().post('/appointments').send({
        patientId: c.patientId,
        dentistId: c.dentistId,
        serviceId: c.serviceId,
        startsAt,
        followUpTaskId,
      }),
    );

  const getTask = async (c: Clinic, id: string) =>
    (await as(c.receptionist, http().get(`/follow-ups/${id}`)).expect(200))
      .body as FollowUpDto;

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(t.prisma);
    a = await setUpClinic('Clinic A', 'a.dz');
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('a dentist creates a follow-up; it defaults to them and shows in the open list', async () => {
    const res = await createFollowUp(a).expect(201);
    const task = res.body as FollowUpDto;
    expect(task).toMatchObject({
      status: 'PENDING',
      kind: 'APPOINTMENT',
      dueFrom: '2030-01-06',
      dueTo: '2030-01-12',
      dentist: { id: a.dentistId, displayName: 'Dr Benali' },
      service: { id: a.serviceId },
      patient: { id: a.patientId, lastName: 'Mansouri' },
      createdBy: { name: 'Dr Benali' },
      appointment: null,
    });

    const open = await as(a.receptionist, http().get('/follow-ups')).expect(
      200,
    );
    expect((open.body as FollowUpDto[]).map((f) => f.id)).toEqual([task.id]);

    // Due filter, search and patient filter.
    const early = await as(
      a.receptionist,
      http().get('/follow-ups').query({ dueBefore: '2030-01-05' }),
    ).expect(200);
    expect(early.body).toHaveLength(0);
    const byPhone = await as(
      a.receptionist,
      http().get('/follow-ups').query({ q: '0661' }),
    ).expect(200);
    expect(byPhone.body).toHaveLength(1);
    const byPatient = await as(
      a.receptionist,
      http().get('/follow-ups').query({ patientId: a.patientId }),
    ).expect(200);
    expect(byPatient.body).toHaveLength(1);
  });

  it('validates the date range and the clinic of linked records', async () => {
    await createFollowUp(a, { dueTo: '2030-01-01' }).expect(400);
    await createFollowUp(a, { reason: '' }).expect(400);

    const b = await setUpClinic('Clinic B', 'b.dz');
    await createFollowUp(a, { serviceId: b.serviceId }).expect(400);
    await createFollowUp(a, { assignedToId: b.receptionist.user.id }).expect(
      400,
    );
    await createFollowUp(a, { patientId: b.patientId }).expect(400);
  });

  it('reception logs calls, postpones keeping the range length, then cancels', async () => {
    const task = (await createFollowUp(a).expect(201)).body as FollowUpDto;
    const act = (body: Record<string, unknown>) =>
      as(
        a.receptionist,
        http().post(`/follow-ups/${task.id}/status`).send(body),
      );

    let res = await act({
      status: 'UNREACHABLE',
      note: 'Pas de réponse',
    }).expect(200);
    expect(res.body).toMatchObject({
      status: 'UNREACHABLE',
      contactAttempts: 1,
      lastNote: 'Pas de réponse',
    });
    expect(res.body.lastContactedAt).not.toBeNull();

    res = await act({ status: 'CONTACTED' }).expect(200);
    expect(res.body.contactAttempts).toBe(2);

    await act({ status: 'POSTPONED' }).expect(400); // needs a date
    res = await act({ status: 'POSTPONED', postponeTo: '2030-02-01' }).expect(
      200,
    );
    expect(res.body).toMatchObject({
      status: 'POSTPONED',
      dueFrom: '2030-02-01',
      dueTo: '2030-02-07',
    });

    // BOOKED only comes from booking an appointment.
    await act({ status: 'BOOKED' }).expect(400);

    res = await act({ status: 'CANCELLED' }).expect(200);
    await act({ status: 'CONTACTED' }).expect(409);
    await as(
      a.receptionist,
      http().patch(`/follow-ups/${task.id}`).send({ reason: 'x' }),
    ).expect(409);

    const open = await as(a.receptionist, http().get('/follow-ups')).expect(
      200,
    );
    expect(open.body).toHaveLength(0);
    const done = await as(
      a.receptionist,
      http().get('/follow-ups').query({ scope: 'done' }),
    ).expect(200);
    expect(done.body).toHaveLength(1);
  });

  it('booking from a follow-up links the appointment; completing the visit completes the task', async () => {
    const task = (await createFollowUp(a).expect(201)).body as FollowUpDto;
    const appt = (await book(a, task.id).expect(201)).body as AppointmentDto;

    let current = await getTask(a, task.id);
    expect(current.status).toBe('BOOKED');
    expect(current.appointment).toMatchObject({
      id: appt.id,
      startsAt: STARTS_AT,
    });

    // The same task can't be booked twice.
    const later = new Date(Date.UTC(2030, 0, 8, 13, 0)).toISOString();
    await book(a, task.id, later).expect(409);

    for (const status of ['ARRIVED', 'IN_TREATMENT', 'COMPLETED']) {
      await as(
        a.receptionist,
        http().patch(`/appointments/${appt.id}/status`).send({ status }),
      ).expect(200);
    }
    current = await getTask(a, task.id);
    expect(current.status).toBe('COMPLETED');
  });

  it('cancelling the booked visit puts the follow-up back to pending', async () => {
    const task = (await createFollowUp(a).expect(201)).body as FollowUpDto;
    const appt = (await book(a, task.id).expect(201)).body as AppointmentDto;
    await as(
      a.receptionist,
      http().post(`/appointments/${appt.id}/cancel`).send({}),
    ).expect(200);

    const current = await getTask(a, task.id);
    expect(current.status).toBe('PENDING');
    expect(current.appointment).toBeNull();

    // And it can be booked again.
    await book(a, task.id).expect(201);
  });

  it('a failed booking leaves the follow-up open', async () => {
    const task = (await createFollowUp(a).expect(201)).body as FollowUpDto;
    await book(a).expect(201); // someone else takes 10:00
    await book(a, task.id).expect(409);
    expect((await getTask(a, task.id)).status).toBe('PENDING');
  });

  it("can't book another patient's follow-up or read another clinic's", async () => {
    const task = (await createFollowUp(a).expect(201)).body as FollowUpDto;
    const other = await as(
      a.owner,
      http()
        .post('/patients')
        .send({ firstName: 'Karim', lastName: 'Ziani', phone: '0770112233' }),
    ).expect(201);
    await as(
      a.receptionist,
      http().post('/appointments').send({
        patientId: other.body.id,
        dentistId: a.dentistId,
        serviceId: a.serviceId,
        startsAt: STARTS_AT,
        followUpTaskId: task.id,
      }),
    ).expect(400);

    const b = await setUpClinic('Clinic B', 'b.dz');
    await as(b.owner, http().get(`/follow-ups/${task.id}`)).expect(404);
    await as(
      b.owner,
      http()
        .post(`/follow-ups/${task.id}/status`)
        .send({ status: 'CANCELLED' }),
    ).expect(404);
    const list = await as(
      b.owner,
      http().get('/follow-ups').query({ scope: 'all' }),
    ).expect(200);
    expect(list.body).toHaveLength(0);
  });
});
