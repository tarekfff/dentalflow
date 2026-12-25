import type {
  AppointmentDto,
  AppointmentStatus,
  CrmReportDto,
  LeadDetailDto,
  LeadDto,
  TimelineEntryDto,
  WinBackDto,
} from '@dentalflow/validation';
import { caller, setUpClinic, TestClinic } from './utils/clinic';
import {
  createTestApp,
  resetDatabase,
  signUpClinic,
  TestApp,
} from './utils/test-app';

const DAY_MS = 86_400_000;
// 2030-01-08 10:00 in Algiers (UTC+1).
const at = (hour: number) =>
  new Date(Date.UTC(2030, 0, 8, hour - 1)).toISOString();
const inDays = (days: number) =>
  new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);

describe('CRM (e2e)', () => {
  let t: TestApp;
  let a: TestClinic;
  const call = caller(() => t);

  const request = {
    firstName: 'Nour',
    phone: '0550 11 22 33',
    source: 'INSTAGRAM',
  };
  const createLead = async (body: object = {}, c = a) =>
    (
      await call(c.receptionist, 'post', '/crm/leads', {
        ...request,
        serviceId: c.serviceId,
        ...body,
      }).expect(201)
    ).body as LeadDto;
  const getLead = async (id: string, session = a.owner) =>
    (await call(session, 'get', `/crm/leads/${id}`).expect(200))
      .body as LeadDetailDto;
  const createPatient = async (body: object = {}, c = a) =>
    (
      await call(c.owner, 'post', '/patients', {
        firstName: 'Sarah',
        lastName: 'Mansouri',
        phone: '0661987654',
        ...body,
      }).expect(201)
    ).body.id as string;
  const visitBody = (hour = 10, c = a) => ({
    dentistId: c.dentistId,
    serviceId: c.serviceId,
    startsAt: at(hour),
  });
  const setStatus = (id: string, status: AppointmentStatus) =>
    call(a.receptionist, 'patch', `/appointments/${id}/status`, { status });

  beforeAll(async () => {
    t = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(t.prisma);
    a = await setUpClinic(t, 'a.dz');
  });
  afterAll(async () => {
    await t.app.close();
  });

  describe('requests', () => {
    it('writes one down, answers it, and shows its price to the owner only', async () => {
      const lead = await createLead({ note: 'Demande le prix' });
      expect(lead).toMatchObject({
        stage: 'NEW',
        firstName: 'Nour',
        lastName: null,
        phone: '+213550112233',
        service: { name: 'Détartrage' },
        value: null,
      });
      expect((await getLead(lead.id)).value).toBe(5000);

      const log = `/crm/leads/${lead.id}/interactions`;
      await call(a.receptionist, 'post', log, { kind: 'NOTE' }).expect(400);
      let detail = (
        await call(a.receptionist, 'post', log, { kind: 'NO_ANSWER' }).expect(
          201,
        )
      ).body as LeadDetailDto;
      expect(detail).toMatchObject({ stage: 'NEW', contactAttempts: 1 });
      detail = (
        await call(a.receptionist, 'post', log, {
          kind: 'CALL',
          note: 'Rappeler jeudi',
        }).expect(201)
      ).body;
      expect(detail).toMatchObject({
        stage: 'CONTACTED',
        contactAttempts: 2,
        createdBy: 'Sofia',
      });
      expect(detail.interactions.map((i) => [i.kind, i.note, i.by])).toEqual([
        ['CALL', 'Rappeler jeudi', 'Sofia'],
        ['NO_ANSWER', null, 'Sofia'],
      ]);
    });

    it('counts what has to be answered today', async () => {
      const summary = async () =>
        (await call(a.receptionist, 'get', '/crm/summary').expect(200)).body
          .toAnswer as number;
      const lead = await createLead();
      expect(await summary()).toBe(1);
      const patch = (body: object) =>
        call(a.receptionist, 'patch', `/crm/leads/${lead.id}`, body).expect(
          200,
        );
      await patch({ nextActionOn: inDays(5) });
      expect(await summary()).toBe(0);
      await patch({ nextActionOn: inDays(-1) });
      expect(await summary()).toBe(1);
    });

    it('needs a reason to be lost, and is only booked with a visit', async () => {
      const lead = await createLead();
      const move = (body: object) =>
        call(a.receptionist, 'post', `/crm/leads/${lead.id}/stage`, body);
      await move({ stage: 'BOOKED' }).expect(400);
      await move({ stage: 'LOST' }).expect(400);
      await move({ stage: 'LOST', lostReason: 'PRICE' }).expect(200);

      const list = async (scope: string) =>
        (await call(a.owner, 'get', `/crm/leads?scope=${scope}`).expect(200))
          .body as LeadDto[];
      expect(await list('board')).toHaveLength(0);
      expect(await list('lost')).toMatchObject([
        { stage: 'LOST', lostReason: 'PRICE' },
      ]);

      const { body } = await move({ stage: 'NEW' }).expect(200);
      expect(body).toMatchObject({ stage: 'NEW', lostReason: null });
      await call(a.receptionist, 'delete', `/crm/leads/${lead.id}`).expect(204);
      expect(await list('board')).toHaveLength(0);
    });

    it('books a visit, opens the record, and is won when the person comes', async () => {
      const lead = await createLead();
      const book = (body: object) =>
        call(a.receptionist, 'post', `/crm/leads/${lead.id}/book`, body);
      await book(visitBody()).expect(400);
      const visit = (
        await book({ ...visitBody(), lastName: 'Belkacem' }).expect(201)
      ).body as AppointmentDto;
      expect(visit.patient).toMatchObject({
        firstName: 'Nour',
        lastName: 'Belkacem',
        phone: '+213550112233',
      });
      expect(await getLead(lead.id)).toMatchObject({
        stage: 'BOOKED',
        patientId: visit.patient.id,
        appointment: { id: visit.id },
      });
      await book({ ...visitBody(14), lastName: 'Belkacem' }).expect(409);

      await setStatus(visit.id, 'ARRIVED').expect(200);
      await setStatus(visit.id, 'COMPLETED').expect(200);
      expect((await getLead(lead.id)).stage).toBe('WON');
    });

    it('goes back to be called when the visit is cancelled or missed', async () => {
      const lead = await createLead({ lastName: 'Belkacem' });
      for (const end of ['CANCELLED', 'NO_SHOW']) {
        const { body: visit } = await call(
          a.receptionist,
          'post',
          `/crm/leads/${lead.id}/book`,
          visitBody(),
        ).expect(201);
        if (end === 'CANCELLED') {
          await call(
            a.receptionist,
            'post',
            `/appointments/${visit.id}/cancel`,
            {},
          );
        } else {
          await setStatus(visit.id, 'NO_SHOW').expect(200);
        }
        expect(await getLead(lead.id)).toMatchObject({
          stage: 'CONTACTED',
          appointment: null,
        });
      }
      // One person, one record.
      expect(await t.prisma.patient.count()).toBe(1);
    });

    it('keeps a request open when the visit could not be booked', async () => {
      const lead = await createLead({ lastName: 'Belkacem' });
      const other = await createLead({ firstName: 'Lamia', lastName: 'Kaci' });
      const path = (id: string) => `/crm/leads/${id}/book`;
      await call(a.owner, 'post', path(lead.id), visitBody()).expect(201);
      await call(a.owner, 'post', path(other.id), visitBody()).expect(409);
      expect(await getLead(other.id)).toMatchObject({
        stage: 'NEW',
        appointment: null,
      });
    });

    it('recognizes the visit of someone who asked, booked from the calendar', async () => {
      const lead = await createLead();
      const lamia = await createLead({ firstName: 'Lamia' });
      const patientId = await createPatient({
        firstName: 'NOUR',
        phone: '0550112233',
      });
      const { body: visit } = await call(
        a.receptionist,
        'post',
        '/appointments',
        {
          ...visitBody(),
          patientId,
        },
      ).expect(201);
      expect(await getLead(lead.id)).toMatchObject({
        stage: 'BOOKED',
        patientId,
        appointment: { id: visit.id },
      });
      // Same phone, another person of the family.
      expect((await getLead(lamia.id)).stage).toBe('NEW');
    });

    it('leaves a patient request alone when they come for something else', async () => {
      const patientId = await createPatient();
      const { body: whitening } = await call(a.owner, 'post', '/services', {
        name: 'Blanchiment',
        durationMinutes: 60,
      }).expect(201);
      const lead = await createLead({ patientId, serviceId: whitening.id });
      await call(a.receptionist, 'post', '/appointments', {
        ...visitBody(),
        patientId,
      }).expect(201);
      expect((await getLead(lead.id)).stage).toBe('NEW');
    });
  });

  describe('patients to bring back', () => {
    /** A visit in the past, straight in the database. */
    const past = (
      patientId: string,
      daysAgo: number,
      status: 'COMPLETED' | 'NO_SHOW' | 'CANCELLED',
    ) => {
      const startsAt = new Date(Date.now() - daysAgo * DAY_MS);
      return t.prisma.appointment.create({
        data: {
          organizationId: a.organizationId,
          patientId,
          dentistId: a.dentistId,
          serviceId: a.serviceId,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 1_800_000),
          createdAt: startsAt,
          status,
          cancelledAt: status === 'CANCELLED' ? startsAt : null,
        },
      });
    };
    const list = async (query = '') =>
      (await call(a.receptionist, 'get', `/crm/win-back?${query}`).expect(200))
        .body as WinBackDto;

    it('sorts them by what happened last, and leaves out who comes back anyway', async () => {
      const add = async (
        firstName: string,
        ...visits: [number, 'COMPLETED' | 'NO_SHOW' | 'CANCELLED'][]
      ) => {
        const id = await createPatient({ firstName });
        for (const [days, status] of visits) await past(id, days, status);
        return id;
      };
      await add('Missed', [40, 'COMPLETED'], [10, 'NO_SHOW']);
      await add('Cancelled', [20, 'CANCELLED']);
      await add('Faithful', [500, 'COMPLETED'], [300, 'COMPLETED']);
      await add('Once', [220, 'COMPLETED']);
      await add('Recent', [30, 'COMPLETED']);
      await add('Never');
      const coming = await add('Coming', [250, 'COMPLETED']);
      await call(a.receptionist, 'post', '/appointments', {
        ...visitBody(),
        patientId: coming,
      }).expect(201);
      const onList = await add('OnTheList', [251, 'COMPLETED']);
      await call(a.receptionist, 'post', '/follow-ups', {
        patientId: onList,
        reason: 'Contrôle',
        dueFrom: inDays(10),
      }).expect(201);
      const refused = await add('Refused', [252, 'COMPLETED']);
      await call(a.receptionist, 'patch', `/patients/${refused}`, {
        recallOptOut: true,
      }).expect(200);

      const first = await list();
      expect(first).toMatchObject({
        segment: 'MISSED',
        counts: { MISSED: 1, CANCELLED: 1, INACTIVE: 2 },
        total: 1,
        paused: 0,
      });
      expect(first.items[0]).toMatchObject({ firstName: 'Missed', visits: 1 });
      const names = async (query: string) =>
        (await list(query)).items.map((p) => p.firstName);
      expect(await names('segment=CANCELLED')).toEqual(['Cancelled']);
      expect(await names('segment=INACTIVE')).toEqual(['Faithful', 'Once']);
      expect(await names('segment=INACTIVE&months=9')).toEqual(['Faithful']);
      const { body } = await call(a.owner, 'get', '/crm/summary').expect(200);
      expect(body.winBack).toBe(4);
    });

    it('pauses someone who was called, and counts them when they return', async () => {
      const id = await createPatient();
      await past(id, 300, 'COMPLETED');
      const log = `/crm/patients/${id}/interactions`;
      await call(a.receptionist, 'post', log, { kind: 'NO_ANSWER' }).expect(
        204,
      );
      expect((await list()).counts.INACTIVE).toBe(1);
      await call(a.receptionist, 'post', log, { kind: 'WHATSAPP' }).expect(204);
      expect(await list()).toMatchObject({
        counts: { INACTIVE: 0 },
        paused: 1,
      });

      const report = async () =>
        (await call(a.owner, 'get', '/crm/report?period=30d').expect(200))
          .body as CrmReportDto;
      expect((await report()).winBack).toEqual({ called: 1, returned: 0 });
      await call(a.receptionist, 'post', '/appointments', {
        ...visitBody(),
        patientId: id,
      }).expect(201);
      expect((await report()).winBack).toEqual({ called: 1, returned: 1 });
    });

    it('puts them on the call list once', async () => {
      const id = await createPatient();
      await past(id, 300, 'COMPLETED');
      const send = () =>
        call(a.receptionist, 'post', '/crm/win-back/follow-ups', {
          patientIds: [id],
          reason: 'Pas revenu depuis 6 mois',
        });
      expect((await send().expect(201)).body).toEqual({ created: 1 });
      expect((await list()).counts.INACTIVE).toBe(0);
      const { body } = await call(a.receptionist, 'get', '/follow-ups').expect(
        200,
      );
      expect(body).toMatchObject([
        { reason: 'Pas revenu depuis 6 mois', patient: { id } },
      ]);
      await send().expect(409);
    });

    it('tells the whole story on the patient page', async () => {
      const id = await createPatient();
      await past(id, 300, 'COMPLETED');
      await call(a.receptionist, 'post', `/crm/patients/${id}/interactions`, {
        kind: 'NOTE',
        note: 'Préfère le matin',
      }).expect(204);
      await createLead({ patientId: id });
      const { body } = await call(
        a.receptionist,
        'get',
        `/patients/${id}/timeline`,
      ).expect(200);
      expect((body as TimelineEntryDto[]).map((e) => e.type)).toEqual([
        'request',
        'interaction',
        'visit',
      ]);
    });
  });

  it('reports what became of the requests, with money for the owner only', async () => {
    const won = await createLead({ lastName: 'Belkacem' });
    const { body: visit } = await call(
      a.receptionist,
      'post',
      `/crm/leads/${won.id}/book`,
      visitBody(),
    ).expect(201);
    await setStatus(visit.id, 'ARRIVED').expect(200);
    await setStatus(visit.id, 'COMPLETED').expect(200);
    const lost = await createLead({ firstName: 'Adel', source: 'PHONE' });
    await call(a.owner, 'post', `/crm/leads/${lost.id}/stage`, {
      stage: 'LOST',
      lostReason: 'NO_ANSWER',
    }).expect(200);
    await createLead({ firstName: 'Lamia' });

    const { body } = await call(a.owner, 'get', '/crm/report').expect(200);
    expect(body).toMatchObject({
      period: '90d',
      stages: { NEW: 1, CONTACTED: 0, BOOKED: 0, WON: 1, LOST: 1 },
      sources: [
        { source: 'INSTAGRAM', leads: 2, won: 1 },
        { source: 'PHONE', leads: 1, won: 0 },
      ],
      lostReasons: [{ reason: 'NO_ANSWER', leads: 1 }],
      wonValue: 5000,
    });
    const desk = await call(a.receptionist, 'get', '/crm/report').expect(200);
    expect(desk.body.wonValue).toBeNull();
  });

  it('never shows or takes anything from another clinic', async () => {
    const b = await setUpClinic(t, 'b.dz');
    const lead = await createLead({ lastName: 'Belkacem' });
    const patientId = await createPatient();
    for (const [method, path, body] of [
      ['get', `/crm/leads/${lead.id}`, undefined],
      ['patch', `/crm/leads/${lead.id}`, { note: 'x' }],
      ['delete', `/crm/leads/${lead.id}`, undefined],
      ['post', `/crm/leads/${lead.id}/stage`, { stage: 'WON' }],
      ['post', `/crm/leads/${lead.id}/interactions`, { kind: 'CALL' }],
      ['post', `/crm/leads/${lead.id}/book`, visitBody(10, b)],
      ['post', `/crm/patients/${patientId}/interactions`, { kind: 'CALL' }],
      ['get', `/patients/${patientId}/timeline`, undefined],
    ] as const) {
      await call(b.owner, method, path, body).expect(404);
    }
    expect((await call(b.owner, 'get', '/crm/leads').expect(200)).body).toEqual(
      [],
    );
    await call(b.owner, 'post', '/crm/leads', {
      ...request,
      serviceId: a.serviceId,
    }).expect(400);
    await call(b.owner, 'post', '/crm/leads', { ...request, patientId }).expect(
      400,
    );
    await call(b.owner, 'post', '/crm/win-back/follow-ups', {
      patientIds: [patientId],
      reason: 'x',
    }).expect(409);
  });

  it('is closed when the plan does not include it', async () => {
    const solo = await signUpClinic(t, 'Solo', 'solo@c.dz', 'solo');
    const { body } = await call(solo, 'get', '/crm/leads').expect(402);
    expect(body).toMatchObject({ code: 'PLAN_FEATURE', feature: 'CRM' });
    await call(solo, 'post', '/crm/leads', request).expect(402);
  });
});
