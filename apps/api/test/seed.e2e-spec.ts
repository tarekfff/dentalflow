import request from 'supertest';
import {
  addDays,
  zonedDate,
  zonedTimeToUtc,
  type AppointmentDto,
  type FollowUpDto,
  type LeadDto,
  type WinBackDto,
} from '@dentalflow/validation';
import {
  DEMO_PASSWORD,
  DEMO_TIMEZONE,
  DEMO_USERS,
  seedDemo,
} from '../src/seed/demo-seed';
import { createTestApp, resetDatabase, TestApp } from './utils/test-app';

describe('Demo seed (e2e)', () => {
  let t: TestApp;
  const http = () => request(t.app.getHttpServer());

  beforeAll(async () => {
    t = await createTestApp();
    await resetDatabase(t.prisma);
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('builds the demo clinic, and can run again', async () => {
    const now = new Date();
    await seedDemo(t.prisma, { now, bcryptRounds: 4 });
    const summary = await seedDemo(t.prisma, { now, bcryptRounds: 4 });
    expect(summary).toMatchObject({
      dentists: 3,
      services: 6,
      patients: 240,
      followUps: 15,
    });
    expect(summary.appointments).toBeGreaterThan(40);
    expect(summary.pastAppointments).toBeGreaterThan(2000);
    expect(await t.prisma.organization.count()).toBe(1);
    expect(await t.prisma.patient.count()).toBe(240);

    // Every demo account can log in; the receptionist sees the week.
    for (const user of Object.values(DEMO_USERS)) {
      await http()
        .post('/auth/login')
        .send({ email: user.email, password: DEMO_PASSWORD })
        .expect(200);
    }
    const login = await http()
      .post('/auth/login')
      .send({ email: DEMO_USERS.reception.email, password: DEMO_PASSWORD })
      .expect(200);
    const as = (req: request.Test) =>
      req.auth(login.body.accessToken, { type: 'bearer' });
    // Whole days, at the clinic: three back, today and three ahead.
    const midnight = (days: number) =>
      zonedTimeToUtc(
        addDays(zonedDate(now, DEMO_TIMEZONE), days),
        0,
        DEMO_TIMEZONE,
      );
    const week = await as(
      http()
        .get('/appointments')
        .query({
          from: midnight(-3).toISOString(),
          to: midnight(4).toISOString(),
          includeCancelled: 'true',
        }),
    ).expect(200);
    expect((week.body as AppointmentDto[]).length).toBe(summary.appointments);

    const followUps = await as(
      http().get('/follow-ups').query({ scope: 'all' }),
    ).expect(200);
    const booked = (followUps.body as FollowUpDto[]).filter(
      (f) => f.status === 'BOOKED',
    );
    expect(booked.length).toBeGreaterThan(0);
    expect(booked.every((f) => f.appointment !== null)).toBe(true);

    // Something to see in each part of the CRM and of the stock.
    const board = await as(http().get('/crm/leads')).expect(200);
    expect(new Set((board.body as LeadDto[]).map((l) => l.stage))).toEqual(
      new Set(['NEW', 'CONTACTED', 'BOOKED', 'WON']),
    );
    const { counts } = (await as(http().get('/crm/win-back')).expect(200))
      .body as WinBackDto;
    expect(Math.min(...Object.values(counts))).toBeGreaterThan(0);
    const stock = await as(http().get('/stock/summary')).expect(200);
    expect(stock.body).toMatchObject({ items: 13, out: 1 });
    // The history of each lot adds up to what is left of it.
    const [wrong] = await t.prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM (
        SELECT l."id" FROM "StockLot" l LEFT JOIN "StockMovement" m ON m."lotId" = l."id"
        GROUP BY l."id" HAVING coalesce(sum(m."quantity"), 0) <> l."quantity"
      ) lots`;
    expect(wrong.n).toBe(0);

    // The booking page works for the demo clinic.
    const clinic = await http().get('/public/clinics/demo').expect(200);
    expect(clinic.body.dentists).toHaveLength(3);
    // Two years of visits, seeded twice.
  }, 30_000);
});
