import request from 'supertest';
import type {
  AuthResponse,
  PatientDto,
  PatientListDto,
} from '@dentalflow/validation';
import {
  addMember,
  createTestApp,
  resetDatabase,
  signUpClinic,
  TestApp,
} from './utils/test-app';

describe('Patients (e2e)', () => {
  let t: TestApp;
  let owner: AuthResponse;
  const http = () => request(t.app.getHttpServer());
  const as = (session: AuthResponse, req: request.Test) =>
    req.auth(session.accessToken, { type: 'bearer' });

  const amina = {
    firstName: 'Amina',
    lastName: 'Belkacem',
    phone: '0555 12 34 56',
    email: 'Amina@Example.com',
    dateOfBirth: '1990-04-12',
    preferredChannel: 'WHATSAPP',
    notes: 'Préfère les rendez-vous le matin',
  };

  async function create(session: AuthResponse, body: object) {
    const res = await as(session, http().post('/patients').send(body)).expect(
      201,
    );
    return res.body as PatientDto;
  }

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(t.prisma);
    owner = await signUpClinic(t, 'Clinic A', 'owner@a.dz');
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('a receptionist creates a patient with normalized contact details', async () => {
    const receptionist = await addMember(t, owner, 'r@a.dz', 'RECEPTIONIST');
    const patient = await create(receptionist, amina);
    expect(patient).toMatchObject({
      firstName: 'Amina',
      lastName: 'Belkacem',
      phone: '+213555123456',
      email: 'amina@example.com',
      dateOfBirth: '1990-04-12',
      preferredChannel: 'WHATSAPP',
      notes: 'Préfère les rendez-vous le matin',
      archived: false,
    });

    const fetched = await as(
      owner,
      http().get(`/patients/${patient.id}`),
    ).expect(200);
    expect(fetched.body).toEqual(patient);
  });

  it('needs only a name and a phone; empty optional fields become null', async () => {
    const patient = await create(owner, {
      firstName: 'Yacine',
      lastName: 'Mansouri',
      phone: '0661000000',
      email: '',
      dateOfBirth: '',
      notes: '',
    });
    expect(patient).toMatchObject({
      email: null,
      dateOfBirth: null,
      notes: null,
      preferredChannel: 'PHONE',
    });
  });

  it('validates input', async () => {
    const res = await as(
      owner,
      http()
        .post('/patients')
        .send({
          firstName: '',
          lastName: 'X',
          phone: '12',
          email: 'nope',
          dateOfBirth: '1990-13-01',
        }),
    ).expect(400);
    expect(res.body.errors.map((e: { path: string }) => e.path).sort()).toEqual(
      ['dateOfBirth', 'email', 'firstName', 'phone'],
    );
  });

  it('edits a patient without touching other fields, and archives it', async () => {
    const patient = await create(owner, amina);
    const updated = await as(
      owner,
      http()
        .patch(`/patients/${patient.id}`)
        .send({ notes: 'Rappeler après 17h', email: '' }),
    ).expect(200);
    expect(updated.body).toMatchObject({
      notes: 'Rappeler après 17h',
      email: null,
      preferredChannel: 'WHATSAPP',
      phone: '+213555123456',
    });

    await as(
      owner,
      http().patch(`/patients/${patient.id}`).send({ archived: true }),
    ).expect(200);
    const active = await as(owner, http().get('/patients')).expect(200);
    expect((active.body as PatientListDto).total).toBe(0);
    const archived = await as(
      owner,
      http().get('/patients').query({ archived: 'true' }),
    ).expect(200);
    expect((archived.body as PatientListDto).items.map((p) => p.id)).toEqual([
      patient.id,
    ]);
  });

  it('searches by name, phone and email, sorted and paginated', async () => {
    await create(owner, amina);
    await create(owner, {
      firstName: 'Karim',
      lastName: 'Belkacem',
      phone: '0770 11 22 33',
    });
    await create(owner, {
      firstName: 'Sarah',
      lastName: 'Ziani',
      phone: '0661 98 76 54',
      email: 'sarah@mail.dz',
    });

    const search = async (q: string) => {
      const res = await as(owner, http().get('/patients').query({ q })).expect(
        200,
      );
      return (res.body as PatientListDto).items.map((p) => p.firstName);
    };
    expect(await search('belk')).toEqual(['Amina', 'Karim']);
    expect(await search('amina belkacem')).toEqual(['Amina']);
    expect(await search('0555 12')).toEqual(['Amina']);
    expect(await search('77011')).toEqual(['Karim']);
    expect(await search('+213661')).toEqual(['Sarah']);
    expect(await search('MAIL.DZ')).toEqual(['Sarah']);
    expect(await search('nobody')).toEqual([]);

    const page2 = await as(
      owner,
      http().get('/patients').query({ pageSize: 2, page: 2 }),
    ).expect(200);
    expect(page2.body).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect((page2.body as PatientListDto).items.map((p) => p.lastName)).toEqual(
      ['Ziani'],
    );
  });

  it("one clinic can't read, find or change another clinic's patients", async () => {
    const patient = await create(owner, amina);
    const b = await signUpClinic(t, 'Clinic B', 'owner@b.dz');

    const list = await as(
      b,
      http().get('/patients').query({ q: 'amina' }),
    ).expect(200);
    expect(list.body).toMatchObject({ items: [], total: 0 });
    await as(b, http().get(`/patients/${patient.id}`)).expect(404);
    await as(
      b,
      http().patch(`/patients/${patient.id}`).send({ notes: 'hacked' }),
    ).expect(404);

    const still = await as(owner, http().get(`/patients/${patient.id}`)).expect(
      200,
    );
    expect(still.body.notes).toBe(amina.notes);
  });
});
