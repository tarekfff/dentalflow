import request from 'supertest';
import type {
  AdminClinicsDto,
  AdminOfferDto,
  AuthResponse,
  DentistDto,
  PlanOfferDto,
  SubscriptionDto,
} from '@dentalflow/validation';
import { NotificationsProcessor } from '../src/modules/notifications/notifications.processor';
import {
  addMember,
  createTestApp,
  PASSWORD,
  resetDatabase,
  signUpClinic,
  TestApp,
} from './utils/test-app';

const DAY_MS = 86_400_000;

describe('Plans (e2e)', () => {
  let t: TestApp;
  let initial: AdminOfferDto;

  const call = (
    method: 'get' | 'post' | 'put' | 'patch' | 'delete',
    path: string,
    session?: AuthResponse,
    body?: object,
  ) => {
    const req = request(t.app.getHttpServer())[method](path);
    if (session) void req.auth(session.accessToken, { type: 'bearer' });
    return body ? req.send(body) : req;
  };
  const dentist = (name: string) => ({ displayName: name, color: '#2563eb' });
  const orgId = (s: AuthResponse) => s.user.organization.id;

  async function makeAdmin(): Promise<AuthResponse> {
    const session = await signUpClinic(t, 'DentalFlow', 'team@dentalflow.dz');
    await t.prisma.user.update({
      where: { id: session.user.id },
      data: { platformAdmin: true },
    });
    return session;
  }
  const expire = (s: AuthResponse) =>
    t.prisma.organization.update({
      where: { id: orgId(s) },
      data: { planEndsAt: new Date(Date.now() - 1000) },
    });

  beforeAll(async () => {
    t = await createTestApp();
    await resetDatabase(t.prisma);
    initial = (await call('get', '/admin/offer', await makeAdmin()).expect(200))
      .body as AdminOfferDto;
  });

  /** The offer is shared by every test: put it back. */
  afterEach(async () => {
    for (const { id, clinics: _, ...data } of initial.plans) {
      await t.prisma.plan.update({ where: { id }, data });
    }
    await t.prisma.platformSettings.update({
      where: { id: 1 },
      data: initial.settings,
    });
  });

  beforeEach(async () => {
    await resetDatabase(t.prisma);
    t.mail.sent.length = 0;
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('starts with the plans of the home page', async () => {
    const { body } = await call('get', '/public/plans').expect(200);
    const offer = body as PlanOfferDto;
    expect(offer).toMatchObject({
      trialDays: 30,
      yearlyFreeMonths: 2,
      comingSoon: ['WHATSAPP'],
    });
    expect(
      offer.plans.map((p) => [p.id, p.monthlyPrice, p.maxDentists]),
    ).toEqual([
      ['solo', 2500, 1],
      ['cabinet', 4500, 3],
      ['clinique', 6500, null],
    ]);
  });

  describe('sign up', () => {
    it('starts a trial of the chosen plan', async () => {
      const { user } = await signUpClinic(t, 'A', 'a@a.dz', 'solo');
      expect(user.plan).toMatchObject({ id: 'solo', state: 'TRIAL' });
      const left = new Date(user.plan.endsAt!).getTime() - Date.now();
      expect(Math.round(left / DAY_MS)).toBe(30);
      expect(user.platformAdmin).toBe(false);
    });

    it('takes the default plan for an unknown one', async () => {
      const { user } = await signUpClinic(t, 'A', 'a@a.dz', 'gold');
      expect(user.plan.id).toBe('cabinet');
    });

    it('cannot make itself an admin or skip the trial', async () => {
      const { body } = await call('post', '/auth/signup', undefined, {
        clinicName: 'A',
        name: 'A',
        email: 'a@a.dz',
        password: PASSWORD,
        platformAdmin: true,
        planStatus: 'ACTIVE',
        planEndsAt: null,
      }).expect(201);
      expect((body as AuthResponse).user).toMatchObject({
        platformAdmin: false,
        plan: { state: 'TRIAL' },
      });
    });
  });

  describe('features', () => {
    it('opens only what the plan includes', async () => {
      const solo = await signUpClinic(t, 'Solo', 'a@a.dz', 'solo');
      const cabinet = await signUpClinic(t, 'Cabinet', 'b@b.dz', 'cabinet');
      const clinique = await signUpClinic(t, 'Clinique', 'c@c.dz', 'clinique');

      const { body } = await call(
        'get',
        '/reports/overview?period=7d',
        solo,
      ).expect(402);
      expect(body).toMatchObject({
        code: 'PLAN_FEATURE',
        feature: 'STATISTICS',
      });
      await call('get', '/reports/overview?period=7d', cabinet).expect(200);
      await call('get', '/reports/finance?period=7d', cabinet).expect(402);
      await call('get', '/reports/finance?period=7d', clinique).expect(200);
    });

    it('closes dentist logins and own hours without DENTIST_ACCOUNTS', async () => {
      const solo = await signUpClinic(t, 'Solo', 'a@a.dz', 'solo');
      await call('post', '/invitations', solo, {
        email: 'd@d.dz',
        role: 'DENTIST',
      }).expect(402);
      await call('post', '/dentists', solo, {
        ...dentist('Dr A'),
        inviteEmail: 'd@d.dz',
      }).expect(402);
      expect(await t.prisma.dentist.count()).toBe(0);

      const { body } = await call(
        'post',
        '/dentists',
        solo,
        dentist('Dr A'),
      ).expect(201);
      await call(
        'put',
        `/dentists/${(body as DentistDto).id}/availability`,
        solo,
        { slots: [] },
      ).expect(402);
    });

    it('closes WhatsApp, follow-ups and online booking when the plan loses them', async () => {
      const owner = await signUpClinic(t, 'Solo', 'a@a.dz', 'solo');
      const page = `/public/clinics/${owner.user.organization.slug}`;
      expect((await call('get', page)).body).toMatchObject({
        bookingOpen: true,
      });
      await call('get', '/follow-ups', owner).expect(200);

      await t.prisma.plan.update({
        where: { id: 'solo' },
        data: { features: [] },
      });
      await call('get', '/follow-ups', owner).expect(402);
      await call('post', '/whatsapp/connect', owner).expect(402);
      expect((await call('get', page)).body).toMatchObject({
        bookingOpen: false,
      });
      await call('post', `${page}/bookings`, undefined, {
        serviceId: crypto.randomUUID(),
        dentistId: crypto.randomUUID(),
        startsAt: new Date(Date.now() + DAY_MS).toISOString(),
        firstName: 'Amina',
        lastName: 'Belkacem',
        phone: '0555123456',
      }).expect(403);
    });
  });

  describe('limits', () => {
    it('stops at the dentists of the plan, archived ones do not count', async () => {
      const owner = await signUpClinic(t, 'Solo', 'a@a.dz', 'solo');
      const first = (await call('post', '/dentists', owner, dentist('Dr A')))
        .body as DentistDto;
      const { body } = await call(
        'post',
        '/dentists',
        owner,
        dentist('Dr B'),
      ).expect(402);
      expect(body).toMatchObject({
        code: 'PLAN_LIMIT',
        limit: 'dentists',
        max: 1,
      });

      const archive = `/dentists/${first.id}`;
      await call('patch', archive, owner, { active: false }).expect(200);
      await call('post', '/dentists', owner, dentist('Dr B')).expect(201);
      // Bringing the first one back would make two.
      await call('patch', archive, owner, { active: true }).expect(402);
    });

    it('lets only one of two simultaneous requests take the last place', async () => {
      const owner = await signUpClinic(t, 'Solo', 'a@a.dz', 'solo');
      const results = await Promise.all(
        ['Dr A', 'Dr B', 'Dr C'].map((name) =>
          call('post', '/dentists', owner, dentist(name)),
        ),
      );
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        201, 402, 402,
      ]);
    });

    it('counts invitations that wait, and checks again when one is accepted', async () => {
      const owner = await signUpClinic(t, 'Cabinet', 'a@a.dz', 'cabinet');
      const invite = (email: string, role = 'DENTIST') =>
        call('post', '/invitations', owner, { email, role });
      await invite('1@d.dz').expect(201);
      await invite('2@d.dz').expect(201);
      const third = await invite('3@d.dz').expect(201);
      await invite('4@d.dz').expect(402);
      // A new link for the same person is not a fourth dentist.
      await invite('2@d.dz').expect(201);

      await t.prisma.plan.update({
        where: { id: 'cabinet' },
        data: { maxDentists: 2 },
      });
      await call('post', '/invitations/accept', undefined, {
        token: (third.body as { token: string }).token,
        name: 'Dr C',
        password: PASSWORD,
      }).expect(402);
      expect(await t.prisma.dentist.count()).toBe(0);
    });

    it('limits receptionists when the plan says so', async () => {
      await t.prisma.plan.update({
        where: { id: 'solo' },
        data: { maxReceptionists: 1 },
      });
      const owner = await signUpClinic(t, 'Solo', 'a@a.dz', 'solo');
      await addMember(t, owner, 'r1@a.dz', 'RECEPTIONIST');
      const { body } = await call('post', '/invitations', owner, {
        email: 'r2@a.dz',
        role: 'RECEPTIONIST',
      }).expect(402);
      expect(body).toMatchObject({ limit: 'receptionists', max: 1 });
    });
  });

  describe('when the plan is over', () => {
    it('leaves the clinic read-only', async () => {
      const owner = await signUpClinic(t, 'A', 'a@a.dz', 'clinique');
      const d = (await call('post', '/dentists', owner, dentist('Dr A')))
        .body as DentistDto;
      const patient = {
        firstName: 'Amina',
        lastName: 'Belkacem',
        phone: '0555123456',
      };
      await call('post', '/patients', owner, patient).expect(201);
      await expire(owner);

      await call('get', '/patients', owner).expect(200);
      await call('get', '/dentists', owner).expect(200);
      const { body } = await call('post', '/patients', owner, patient).expect(
        402,
      );
      expect(body).toMatchObject({ code: 'PLAN_EXPIRED' });
      await call('put', '/organization/hours', owner, { slots: [] }).expect(
        402,
      );
      await call('patch', `/dentists/${d.id}`, owner, {
        displayName: 'X',
      }).expect(402);
      // Archiving stays possible, to fit a smaller plan.
      await call('patch', `/dentists/${d.id}`, owner, { active: false }).expect(
        200,
      );
      const page = `/public/clinics/${owner.user.organization.slug}`;
      expect((await call('get', page)).body).toMatchObject({
        bookingOpen: false,
      });
    });

    it('stops reminders, and sends them again with a plan', async () => {
      const owner = await signUpClinic(t, 'A', 'a@a.dz', 'clinique');
      const organizationId = orgId(owner);
      const startsAt = new Date(Date.now() + DAY_MS);
      const [d, s, p] = await Promise.all([
        t.prisma.dentist.create({
          data: { ...dentist('Dr A'), organizationId },
        }),
        t.prisma.service.create({
          data: { name: 'Contrôle', durationMinutes: 30, organizationId },
        }),
        t.prisma.patient.create({
          data: {
            organizationId,
            firstName: 'Amina',
            lastName: 'B',
            phone: '+213555123456',
            email: 'amina@example.com',
          },
        }),
      ]);
      const appt = await t.prisma.appointment.create({
        data: {
          organizationId,
          dentistId: d.id,
          serviceId: s.id,
          patientId: p.id,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 30 * 60_000),
        },
      });
      const job = {
        kind: 'REMINDER_24H' as const,
        appointmentId: appt.id,
        organizationId,
        startsAt: startsAt.toISOString(),
      };
      const processor = t.app.get(NotificationsProcessor);
      await expire(owner);
      expect(await processor.process('one', job)).toBe('skipped');
      await t.prisma.organization.update({
        where: { id: organizationId },
        data: { planEndsAt: null },
      });
      expect(await processor.process('two', job)).toBe('sent');
    });
  });

  describe('choosing a plan', () => {
    const choose = (s: AuthResponse, planId: string) =>
      call('post', '/subscription/plan', s, { planId });

    it('changes at once during the trial, which keeps its end', async () => {
      const owner = await signUpClinic(t, 'A', 'a@a.dz', 'solo');
      const { body } = await choose(owner, 'clinique').expect(200);
      expect(body as SubscriptionDto).toMatchObject({
        plan: {
          id: 'clinique',
          state: 'TRIAL',
          endsAt: owner.user.plan.endsAt,
        },
        requestedPlanId: null,
      });
      await call('get', '/reports/finance?period=7d', owner).expect(200);
    });

    it('asks the admins otherwise, with one e-mail', async () => {
      await makeAdmin();
      const owner = await signUpClinic(t, 'Cabinet A', 'a@a.dz', 'solo');
      await expire(owner);
      t.mail.sent.length = 0;
      await choose(owner, 'cabinet').expect(200);
      const { body } = await choose(owner, 'cabinet').expect(200);
      expect(body as SubscriptionDto).toMatchObject({
        plan: { id: 'solo', state: 'EXPIRED' },
        requestedPlanId: 'cabinet',
      });
      expect(t.mail.sent.map((m) => [m.to, m.subject])).toEqual([
        ['team@dentalflow.dz', 'Cabinet A demande le plan Cabinet'],
      ]);
      // Asking is not having.
      await call('post', '/dentists', owner, dentist('Dr A')).expect(402);
    });

    it('is for the owner, and only for plans that hold the dentists', async () => {
      const owner = await signUpClinic(t, 'A', 'a@a.dz', 'clinique');
      const reception = await addMember(t, owner, 'r@a.dz', 'RECEPTIONIST');
      await choose(reception, 'solo').expect(403);
      for (const name of ['Dr A', 'Dr B'])
        await call('post', '/dentists', owner, dentist(name)).expect(201);
      await choose(owner, 'solo').expect(409);
      await choose(owner, 'gold').expect(409);
      await choose(owner, 'cabinet').expect(200);
    });
  });

  describe('administration', () => {
    it('does not exist for anyone else', async () => {
      const owner = await signUpClinic(t, 'A', 'a@a.dz');
      await call('get', '/admin/clinics').expect(401);
      await call('get', '/admin/clinics', owner).expect(404);
      await call('get', '/admin/offer', owner).expect(404);
      await call('put', `/admin/clinics/${orgId(owner)}/subscription`, owner, {
        planId: 'clinique',
        status: 'ACTIVE',
        endsAt: null,
      }).expect(404);
      await call('put', '/admin/settings', owner, initial.settings).expect(404);
      await call('put', '/admin/plans/solo', owner, initial.plans[0]).expect(
        404,
      );
    });

    it('sets a plan and its end, and that answers the request', async () => {
      const admin = await makeAdmin();
      const owner = await signUpClinic(t, 'Cabinet A', 'a@a.dz', 'solo');
      await expire(owner);
      await call('post', '/subscription/plan', owner, { planId: 'cabinet' });

      const waiting = (
        await call('get', '/admin/clinics?filter=requests', admin).expect(200)
      ).body as AdminClinicsDto;
      expect(waiting.items).toMatchObject([
        {
          id: orgId(owner),
          state: 'EXPIRED',
          requestedPlanId: 'cabinet',
          owner: { email: 'a@a.dz' },
        },
      ]);
      expect(waiting.counts).toMatchObject({ all: 2, requests: 1, expired: 1 });

      const path = `/admin/clinics/${orgId(owner)}/subscription`;
      const endsAt = new Date(Date.now() + 365 * DAY_MS).toISOString();
      await call('put', path, admin, {
        planId: 'cabinet',
        status: 'TRIAL',
        endsAt: null,
      }).expect(400);
      const { body } = await call('put', path, admin, {
        planId: 'cabinet',
        status: 'ACTIVE',
        endsAt,
      }).expect(200);
      expect(body).toMatchObject({
        planId: 'cabinet',
        state: 'ACTIVE',
        endsAt,
        requestedPlanId: null,
      });
      await call('post', '/dentists', owner, dentist('Dr A')).expect(201);
      const log = await t.prisma.auditLog.findMany({
        where: { organizationId: orgId(owner), entityType: 'Subscription' },
        orderBy: { createdAt: 'asc' },
      });
      expect(log.map((l) => l.action)).toEqual([
        'plan_requested',
        'plan_changed',
      ]);
    });

    it('changes prices, limits and features for everyone at once', async () => {
      const admin = await makeAdmin();
      const owner = await signUpClinic(t, 'A', 'a@a.dz', 'solo');
      await call('get', '/reports/finance?period=7d', owner).expect(402);
      const { body } = await call('put', '/admin/plans/solo', admin, {
        name: 'Essentiel',
        monthlyPrice: 3000,
        maxDentists: 2,
        maxReceptionists: null,
        features: ['FINANCE', 'FOLLOW_UPS'],
      }).expect(200);
      expect((body as AdminOfferDto).plans[0]).toMatchObject({
        name: 'Essentiel',
        clinics: 1,
      });

      await call('get', '/reports/finance?period=7d', owner).expect(200);
      const offer = (await call('get', '/public/plans')).body as PlanOfferDto;
      expect(offer.plans[0]).toEqual({
        id: 'solo',
        name: 'Essentiel',
        monthlyPrice: 3000,
        maxDentists: 2,
        maxReceptionists: null,
        features: ['FOLLOW_UPS', 'FINANCE'],
      });
      await call('put', '/admin/plans/solo', admin, {
        ...initial.plans[0],
        monthlyPrice: -1,
      }).expect(400);
      await call('put', '/admin/plans/gold', admin, initial.plans[0]).expect(
        404,
      );
    });

    it('changes the trial for new clinics, or turns it off', async () => {
      const admin = await makeAdmin();
      const before = await signUpClinic(t, 'A', 'a@a.dz');
      await call('put', '/admin/settings', admin, {
        ...initial.settings,
        trialDays: 7,
      }).expect(200);
      const week = await signUpClinic(t, 'B', 'b@b.dz');
      const days = (s: AuthResponse) =>
        Math.round(
          (new Date(s.user.plan.endsAt!).getTime() - Date.now()) / DAY_MS,
        );
      expect([days(before), days(week)]).toEqual([30, 7]);

      await call('put', '/admin/settings', admin, {
        ...initial.settings,
        trialEnabled: false,
      }).expect(200);
      expect((await call('get', '/public/plans')).body).toMatchObject({
        trialDays: 0,
      });
      const none = await signUpClinic(t, 'C', 'c@c.dz');
      expect(none.user.plan.state).toBe('EXPIRED');
    });
  });
});
