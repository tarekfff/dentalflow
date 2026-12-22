import request from 'supertest';
import {
  addDays,
  isoWeekday,
  zonedDate,
  zonedTimeToUtc,
  type AuthResponse,
  type FinanceReportDto,
  type OverviewReportDto,
} from '@dentalflow/validation';
import {
  addMember,
  createTestApp,
  resetDatabase,
  signUpClinic,
  TestApp,
} from './utils/test-app';

const TZ = 'Africa/Algiers';

describe('Reports (e2e)', () => {
  let t: TestApp;
  let owner: AuthResponse;
  let reception: AuthResponse;
  let other: AuthResponse;
  let dentistId: string;
  let patientId: string;
  let scaling: string;
  let checkup: string;
  const today = zonedDate(new Date(), TZ);

  const get = <T>(path: string, who: AuthResponse, status = 200) =>
    request(t.app.getHttpServer())
      .get(path)
      .auth(who.accessToken, { type: 'bearer' })
      .expect(status)
      .then((res) => res.body as T);

  beforeAll(async () => {
    t = await createTestApp();
    await resetDatabase(t.prisma);
    owner = await signUpClinic(t, 'Reports', 'owner@reports.dz');
    reception = await addMember(t, owner, 'desk@reports.dz', 'RECEPTIONIST');
    other = await signUpClinic(t, 'Other', 'owner@other.dz');
    const organizationId = owner.user.organization.id;

    dentistId = (
      await t.prisma.dentist.create({
        data: {
          organizationId,
          displayName: 'Dr Amrani',
          color: '#0f766e',
          createdAt: new Date(Date.now() - 400 * 86_400_000),
          availabilities: {
            // Eight hours, every day.
            create: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
              organizationId,
              weekday,
              startMinute: 540,
              endMinute: 1020,
            })),
          },
        },
      })
    ).id;
    const service = (name: string, price: number | null) =>
      t.prisma.service.create({
        data: { organizationId, name, durationMinutes: 60, price },
      });
    scaling = (await service('Détartrage', 5000)).id;
    checkup = (await service('Contrôle', null)).id;
    patientId = (
      await t.prisma.patient.create({
        data: {
          organizationId,
          firstName: 'Amina',
          lastName: 'Belkacem',
          phone: '+213550000001',
          createdAt: zonedTimeToUtc(addDays(today, -2), 600, TZ),
        },
      })
    ).id;

    const visit = (
      days: number,
      hour: number,
      status: 'COMPLETED' | 'NO_SHOW' | 'CANCELLED' | 'CONFIRMED',
      extra: { price?: number; serviceId?: string; online?: boolean } = {},
    ) =>
      t.prisma.appointment.create({
        data: {
          organizationId,
          patientId,
          dentistId,
          serviceId: extra.serviceId ?? scaling,
          startsAt: zonedTimeToUtc(addDays(today, days), hour * 60, TZ),
          endsAt: zonedTimeToUtc(addDays(today, days), hour * 60 + 60, TZ),
          status,
          price: extra.price ?? null,
          source: extra.online ? 'ONLINE' : 'STAFF',
          createdById: owner.user.id,
        },
      });
    // This week. The first was booked when the treatment cost 4000.
    await visit(-1, 9, 'COMPLETED', { price: 4000 });
    await visit(-1, 10, 'COMPLETED', { online: true });
    await visit(-2, 9, 'COMPLETED', { serviceId: checkup });
    await visit(-3, 9, 'NO_SHOW');
    await visit(-3, 11, 'CANCELLED');
    // The week before.
    await visit(-8, 9, 'COMPLETED');
    // Ahead.
    await visit(2, 9, 'CONFIRMED');
    await visit(40, 9, 'CONFIRMED');
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('counts the visits of the period and compares with the one before', async () => {
    const r = await get<OverviewReportDto>(
      '/reports/overview?period=7d',
      reception,
    );
    expect(r).toMatchObject({
      from: addDays(today, -6),
      to: today,
      totalPatients: 1,
      sources: { online: 1, staff: 3 },
    });
    expect(r.current).toMatchObject({
      visits: 4,
      completed: 3,
      noShows: 1,
      cancelled: 1,
      newPatients: 1,
      noShowRate: 0.25,
    });
    // Four booked hours out of 7 days of 8 hours.
    expect(r.current.fillRate).toBeCloseTo(4 / 56);
    expect(r.previous).toMatchObject({ visits: 1, newPatients: 0 });
    expect(r.series).toHaveLength(7);
    expect(r.series[5]).toMatchObject({
      date: addDays(today, -1),
      visits: 2,
      completed: 2,
    });
    expect(r.services.map((s) => [s.name, s.visits])).toEqual([
      ['Détartrage', 3],
      ['Contrôle', 1],
    ]);
    expect(r.dentists).toMatchObject([{ displayName: 'Dr Amrani', visits: 4 }]);
    // Hours are the clinic's, not UTC.
    expect(r.hours).toContainEqual({
      weekday: isoWeekday(addDays(today, -1)),
      hour: 10,
      visits: 1,
    });
  });

  it('answers for every period, and 30 days by default', async () => {
    const bars = { '7d': 7, '30d': 30, '90d': 15, '12m': 12 };
    for (const [period, length] of Object.entries(bars)) {
      const r = await get<OverviewReportDto>(
        `/reports/overview?period=${period}`,
        owner,
      );
      expect(r.series).toHaveLength(length);
      expect(r.series.reduce((sum, p) => sum + p.visits, 0)).toBe(
        r.current.visits,
      );
    }
    const byDefault = await get<OverviewReportDto>('/reports/overview', owner);
    expect(byDefault.period).toBe('30d');
    await get('/reports/overview?period=1y', owner, 400);
  });

  it('values completed visits at the clinic prices', async () => {
    const r = await get<FinanceReportDto>('/reports/finance?period=7d', owner);
    expect(r).toMatchObject({
      hasPrices: true,
      // 4000 at booking time, and today's 5000 for the visit without a price.
      value: 9000,
      pricedVisits: 2,
      unpricedVisits: 1,
      averagePerVisit: 4500,
      previous: { value: 5000, averagePerVisit: 5000 },
      upcoming: { visits: 1, value: 5000 },
      missed: { visits: 1, value: 5000 },
    });
    expect(r.series[5].value).toBe(9000);
    // Eight days ago lines up with yesterday.
    expect(r.series[5].previous).toBe(5000);
    expect(r.services).toMatchObject([
      { name: 'Détartrage', visits: 2, value: 9000 },
      { name: 'Contrôle', price: null, visits: 1, value: 0 },
    ]);
    expect(r.dentists).toMatchObject([
      { displayName: 'Dr Amrani', visits: 3, value: 9000 },
    ]);
  });

  it('keeps money for the owner', async () => {
    await get('/reports/finance', reception, 403);
  });

  it('never mixes clinics', async () => {
    const overview = await get<OverviewReportDto>('/reports/overview', other);
    expect(overview).toMatchObject({
      totalPatients: 0,
      previous: null,
      services: [],
      hours: [],
    });
    expect(overview.current).toMatchObject({ visits: 0, noShowRate: null });
    const finance = await get<FinanceReportDto>('/reports/finance', other);
    expect(finance).toMatchObject({
      hasPrices: false,
      value: 0,
      previous: null,
    });
  });

  it('saves a price per treatment and keeps it on new appointments', async () => {
    const http = () => request(t.app.getHttpServer());
    const patch = (price: unknown) =>
      http()
        .patch(`/services/${checkup}`)
        .auth(owner.accessToken, { type: 'bearer' })
        .send({ price });
    expect((await patch('1500').expect(200)).body.price).toBe(1500);
    await patch(-5).expect(400);

    const booked = await http()
      .post('/appointments')
      .auth(reception.accessToken, { type: 'bearer' })
      .send({
        patientId,
        dentistId,
        serviceId: checkup,
        startsAt: zonedTimeToUtc(addDays(today, 3), 600, TZ).toISOString(),
      })
      .expect(201);
    expect((await patch('').expect(200)).body.price).toBeNull();
    const saved = await t.prisma.appointment.findUniqueOrThrow({
      where: { id: booked.body.id },
    });
    expect(saved.price).toBe(1500);
  });
});
