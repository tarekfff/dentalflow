import request from 'supertest';
import type {
  AuthResponse,
  DentistDto,
  ServiceDto,
} from '@dentalflow/validation';
import {
  addMember,
  createTestApp,
  resetDatabase,
  signUpClinic,
  TestApp,
} from './utils/test-app';

describe('Clinic setup: dentists, services, availability (e2e)', () => {
  let t: TestApp;
  let owner: AuthResponse;
  const http = () => request(t.app.getHttpServer());
  const as = (session: AuthResponse, req: request.Test) =>
    req.auth(session.accessToken, { type: 'bearer' });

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

  describe('dentists', () => {
    it('owner creates, renames and archives a dentist', async () => {
      const created = await as(
        owner,
        http()
          .post('/dentists')
          .send({ displayName: 'Dr Benali', color: '#2563EB' }),
      ).expect(201);
      expect(created.body).toMatchObject({
        displayName: 'Dr Benali',
        color: '#2563eb',
        active: true,
        userId: null,
      });

      const id = (created.body as DentistDto).id;
      await as(
        owner,
        http()
          .patch(`/dentists/${id}`)
          .send({ displayName: 'Dr S. Benali', active: false }),
      ).expect(200);

      const list = await as(owner, http().get('/dentists')).expect(200);
      expect(list.body).toEqual([
        expect.objectContaining({ displayName: 'Dr S. Benali', active: false }),
      ]);
    });

    it('links a profile to a member of the clinic only once', async () => {
      const me = owner.user.id;
      await as(
        owner,
        http()
          .post('/dentists')
          .send({ displayName: 'Me', color: '#0d9488', userId: me }),
      ).expect(201);
      await as(
        owner,
        http()
          .post('/dentists')
          .send({ displayName: 'Me again', color: '#0d9488', userId: me }),
      ).expect(409);
    });

    it('accepting a dentist invitation creates a dentist profile', async () => {
      const dentist = await addMember(
        t,
        owner,
        'karim@a.dz',
        'DENTIST',
        'Dr Karim',
      );
      const list = await as(owner, http().get('/dentists')).expect(200);
      expect(list.body).toEqual([
        expect.objectContaining({
          displayName: 'Dr Karim',
          userId: dentist.user.id,
          userName: 'Dr Karim',
        }),
      ]);
    });

    it('opens the account of the dentist the owner adds, on the same profile', async () => {
      const saved = await as(
        owner,
        http().post('/dentists').send({
          displayName: 'Dr Arab',
          color: '#2563eb',
          inviteEmail: 'Arab@a.dz',
        }),
      ).expect(201);
      expect(saved.body).toMatchObject({
        userId: null,
        invited: { email: 'arab@a.dz' },
        invitation: { email: 'arab@a.dz', role: 'DENTIST', status: 'pending' },
      });
      const { token } = saved.body.invitation;

      const preview = await http()
        .get('/invitations/preview')
        .query({ token })
        .expect(200);
      expect(preview.body.dentistName).toBe('Dr Arab');
      const session = await http()
        .post('/invitations/accept')
        .send({ token, name: 'Sami Arab', password: 'password123' })
        .expect(200);
      expect(session.body.user.role).toBe('DENTIST');

      const list = await as(owner, http().get('/dentists')).expect(200);
      expect(list.body).toEqual([
        expect.objectContaining({
          id: saved.body.id,
          displayName: 'Dr Arab',
          userId: session.body.user.id,
          userName: 'Sami Arab',
          invited: null,
        }),
      ]);
      // A second account for the same profile is refused.
      await as(
        owner,
        http()
          .patch(`/dentists/${saved.body.id}`)
          .send({ inviteEmail: 'other@a.dz' }),
      ).expect(409);
    });

    it('opens an account for a dentist added before; only the last link works', async () => {
      const { body: dentist } = await as(
        owner,
        http()
          .post('/dentists')
          .send({ displayName: 'Dr Arab', color: '#2563eb' }),
      ).expect(201);
      expect(dentist.invitation).toBeNull();
      const invite = async (inviteEmail: string) =>
        (
          await as(
            owner,
            http().patch(`/dentists/${dentist.id}`).send({ inviteEmail }),
          ).expect(200)
        ).body.invitation.token as string;
      const first = await invite('wrong@a.dz');
      const second = await invite('arab@a.dz');
      await http()
        .get('/invitations/preview')
        .query({ token: first })
        .expect(410);

      // Staff see the dentist, not who was invited.
      const desk = await addMember(t, owner, 'r@a.dz', 'RECEPTIONIST');
      const seen = await as(desk, http().get('/dentists')).expect(200);
      expect(seen.body[0].invited).toBeNull();

      // Linking a member instead closes the link.
      await as(
        owner,
        http().patch(`/dentists/${dentist.id}`).send({ userId: owner.user.id }),
      ).expect(200);
      await http()
        .get('/invitations/preview')
        .query({ token: second })
        .expect(410);
    });

    it('saves nothing when the account is refused', async () => {
      const send = (extra: object) =>
        as(
          owner,
          http()
            .post('/dentists')
            .send({ displayName: 'Dr Arab', color: '#2563eb', ...extra }),
        );
      await send({ inviteEmail: 'owner@a.dz' }).expect(409);
      await send({ inviteEmail: 'not an email' }).expect(400);
      await send({ inviteEmail: 'x@a.dz', userId: owner.user.id }).expect(400);
      expect(await t.prisma.dentist.count()).toBe(0);
      expect(await t.prisma.invitation.count()).toBe(0);
    });

    it('validates input', async () => {
      const res = await as(
        owner,
        http().post('/dentists').send({ displayName: '', color: 'blue' }),
      ).expect(400);
      expect(
        res.body.errors.map((e: { path: string }) => e.path).sort(),
      ).toEqual(['color', 'displayName']);
    });

    it('staff can read but not change dentists', async () => {
      const receptionist = await addMember(t, owner, 'r@a.dz', 'RECEPTIONIST');
      await as(receptionist, http().get('/dentists')).expect(200);
      await as(
        receptionist,
        http().post('/dentists').send({ displayName: 'X', color: '#000000' }),
      ).expect(403);
    });
  });

  describe('services', () => {
    it('owner creates, edits and archives a service', async () => {
      const created = await as(
        owner,
        http()
          .post('/services')
          .send({ name: 'Détartrage', durationMinutes: 30, bufferMinutes: 10 }),
      ).expect(201);
      expect(created.body).toMatchObject({
        name: 'Détartrage',
        durationMinutes: 30,
        bufferMinutes: 10,
        active: true,
      });

      const id = (created.body as ServiceDto).id;
      const updated = await as(
        owner,
        http()
          .patch(`/services/${id}`)
          .send({ durationMinutes: 45, active: false }),
      ).expect(200);
      expect(updated.body).toMatchObject({
        durationMinutes: 45,
        bufferMinutes: 10,
        active: false,
      });
    });

    it('keeps the icon the owner picks, until it is automatic again', async () => {
      const created = await as(
        owner,
        http()
          .post('/services')
          .send({ name: 'Bilan', durationMinutes: 30, icon: 'xray' }),
      ).expect(201);
      const { id, icon } = created.body as ServiceDto;
      expect(icon).toBe('xray');
      const patch = (body: object) =>
        as(owner, http().patch(`/services/${id}`).send(body));

      // Other changes leave it alone.
      expect(
        (await patch({ name: 'Bilan annuel' }).expect(200)).body.icon,
      ).toBe('xray');
      await patch({ icon: 'unicorn' }).expect(400);
      expect((await patch({ icon: null }).expect(200)).body.icon).toBeNull();
    });

    it('rejects durations that are not 5-minute steps', async () => {
      await as(
        owner,
        http().post('/services').send({ name: 'Bad', durationMinutes: 7 }),
      ).expect(400);
      await as(
        owner,
        http().post('/services').send({ name: 'Bad', durationMinutes: 0 }),
      ).expect(400);
    });
  });

  describe('availability', () => {
    let dentistId: string;

    beforeEach(async () => {
      const res = await as(
        owner,
        http()
          .post('/dentists')
          .send({ displayName: 'Dr A', color: '#0d9488' }),
      ).expect(201);
      dentistId = res.body.id;
    });

    it('replaces the weekly hours and returns them sorted', async () => {
      const week = {
        slots: [
          { weekday: 1, startMinute: 14 * 60, endMinute: 18 * 60 },
          { weekday: 1, startMinute: 9 * 60, endMinute: 12 * 60 },
          { weekday: 7, startMinute: 9 * 60, endMinute: 13 * 60 },
        ],
      };
      const res = await as(
        owner,
        http().put(`/dentists/${dentistId}/availability`).send(week),
      ).expect(200);
      expect(res.body).toEqual([
        { weekday: 1, startMinute: 540, endMinute: 720 },
        { weekday: 1, startMinute: 840, endMinute: 1080 },
        { weekday: 7, startMinute: 540, endMinute: 780 },
      ]);

      // A second save replaces, not appends.
      await as(
        owner,
        http()
          .put(`/dentists/${dentistId}/availability`)
          .send({ slots: [{ weekday: 2, startMinute: 600, endMinute: 660 }] }),
      ).expect(200);
      const after = await as(
        owner,
        http().get(`/dentists/${dentistId}/availability`),
      ).expect(200);
      expect(after.body).toEqual([
        { weekday: 2, startMinute: 600, endMinute: 660 },
      ]);
    });

    it("gives the clinic's hours to every dentist without their own", async () => {
      const day = (startMinute: number, endMinute: number) => ({
        slots: [{ weekday: 7, startMinute, endMinute }],
      });
      const add = async (displayName: string) =>
        (
          await as(
            owner,
            http().post('/dentists').send({ displayName, color: '#2563eb' }),
          ).expect(201)
        ).body as DentistDto;
      const hoursOf = async (id: string) =>
        (
          await as(owner, http().get(`/dentists/${id}/availability`)).expect(
            200,
          )
        ).body;
      const setClinic = (body: object) =>
        as(owner, http().put('/organization/hours').send(body)).expect(200);

      const before = await add('Dr Before');
      const own = await add('Dr Own');
      await as(
        owner,
        http().put(`/dentists/${own.id}/availability`).send(day(600, 720)),
      ).expect(200);

      const set = await setClinic(day(540, 1020));
      expect(set.body).toEqual(day(540, 1020).slots);
      const after = await add('Dr After');
      expect(await hoursOf(before.id)).toEqual(day(540, 1020).slots);
      expect(await hoursOf(after.id)).toEqual(day(540, 1020).slots);
      expect(await hoursOf(own.id)).toEqual(day(600, 720).slots);

      // Clinic hours change: only the followers move, until the last one joins them.
      await setClinic(day(480, 960));
      expect(await hoursOf(before.id)).toEqual(day(480, 960).slots);
      expect(await hoursOf(own.id)).toEqual(day(600, 720).slots);
      const back = await as(
        owner,
        http().delete(`/dentists/${own.id}/availability`),
      ).expect(200);
      expect(back.body).toEqual(day(480, 960).slots);
      const list = await as(owner, http().get('/dentists')).expect(200);
      expect(
        (list.body as DentistDto[]).every((d) => d.customHours === false),
      ).toBe(true);
    });

    it('lets a dentist change their own hours, and nobody else change them', async () => {
      const slots = [{ weekday: 1, startMinute: 540, endMinute: 720 }];
      await as(owner, http().put('/organization/hours').send({ slots })).expect(
        200,
      );
      const karim = await addMember(t, owner, 'karim@a.dz', 'DENTIST');
      const desk = await addMember(t, owner, 'desk@a.dz', 'RECEPTIONIST');
      const { body: colleague } = await as(
        owner,
        http()
          .post('/dentists')
          .send({ displayName: 'Dr Other', color: '#2563eb' }),
      ).expect(201);
      const list = await as(karim, http().get('/dentists')).expect(200);
      const mine = (list.body as DentistDto[]).find(
        (d) => d.userId === karim.user.id,
      )!;
      // A dentist who joins by invitation has the clinic's hours at once.
      const start = await as(
        karim,
        http().get(`/dentists/${mine.id}/availability`),
      ).expect(200);
      expect(start.body).toEqual(slots);

      const put = (who: AuthResponse, path: string) =>
        as(
          who,
          http()
            .put(path)
            .send({
              slots: [{ weekday: 2, startMinute: 600, endMinute: 720 }],
            }),
        );
      await put(karim, `/dentists/${mine.id}/availability`).expect(200);
      await put(karim, `/dentists/${colleague.id}/availability`).expect(403);
      await put(karim, '/organization/hours').expect(403);
      await put(desk, `/dentists/${mine.id}/availability`).expect(403);
      await as(
        karim,
        http().delete(`/dentists/${colleague.id}/availability`),
      ).expect(403);

      const other = await signUpClinic(t, 'Clinic B', 'owner@b.dz');
      expect(
        (await as(other, http().get('/organization/hours')).expect(200)).body,
      ).toEqual([]);
      await put(other, `/dentists/${mine.id}/availability`).expect(404);
    });

    it('rejects overlapping or inverted ranges', async () => {
      await as(
        owner,
        http()
          .put(`/dentists/${dentistId}/availability`)
          .send({
            slots: [
              { weekday: 3, startMinute: 540, endMinute: 720 },
              { weekday: 3, startMinute: 700, endMinute: 800 },
            ],
          }),
      ).expect(400);
      await as(
        owner,
        http()
          .put(`/dentists/${dentistId}/availability`)
          .send({ slots: [{ weekday: 3, startMinute: 720, endMinute: 540 }] }),
      ).expect(400);
      await as(
        owner,
        http()
          .put(`/dentists/${dentistId}/availability`)
          .send({ slots: [{ weekday: 8, startMinute: 540, endMinute: 600 }] }),
      ).expect(400);
    });
  });

  describe('clinic isolation', () => {
    it("clinic B can't see or change clinic A's setup", async () => {
      const dentist = await as(
        owner,
        http()
          .post('/dentists')
          .send({ displayName: 'Dr A', color: '#0d9488' }),
      ).expect(201);
      const service = await as(
        owner,
        http().post('/services').send({ name: 'Soin A', durationMinutes: 30 }),
      ).expect(201);
      await as(
        owner,
        http()
          .put(`/dentists/${dentist.body.id}/availability`)
          .send({ slots: [{ weekday: 1, startMinute: 540, endMinute: 600 }] }),
      ).expect(200);

      const b = await signUpClinic(t, 'Clinic B', 'owner@b.dz');
      expect((await as(b, http().get('/dentists')).expect(200)).body).toEqual(
        [],
      );
      expect((await as(b, http().get('/services')).expect(200)).body).toEqual(
        [],
      );

      await as(b, http().get(`/dentists/${dentist.body.id}`)).expect(404);
      await as(
        b,
        http().get(`/dentists/${dentist.body.id}/availability`),
      ).expect(404);
      await as(
        b,
        http()
          .patch(`/dentists/${dentist.body.id}`)
          .send({ displayName: 'Hacked' }),
      ).expect(404);
      await as(
        b,
        http()
          .put(`/dentists/${dentist.body.id}/availability`)
          .send({ slots: [] }),
      ).expect(404);
      await as(
        b,
        http().patch(`/services/${service.body.id}`).send({ name: 'Hacked' }),
      ).expect(404);

      // Clinic B cannot link clinic A's owner to one of its own profiles.
      await as(
        b,
        http()
          .post('/dentists')
          .send({ displayName: 'X', color: '#000000', userId: owner.user.id }),
      ).expect(400);

      // Nothing changed in clinic A.
      const stillA = await as(
        owner,
        http().get(`/dentists/${dentist.body.id}`),
      ).expect(200);
      expect(stillA.body.displayName).toBe('Dr A');
      const hours = await as(
        owner,
        http().get(`/dentists/${dentist.body.id}/availability`),
      ).expect(200);
      expect(hours.body).toHaveLength(1);
      const services = await as(owner, http().get('/services')).expect(200);
      expect(services.body[0].name).toBe('Soin A');
    });
  });
});
