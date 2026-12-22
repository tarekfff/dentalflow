import request from 'supertest';
import type {
  AppointmentDto,
  AuthResponse,
  FreeSlotDto,
  PublicBookingCreatedDto,
  PublicClinicDto,
} from '@dentalflow/validation';
import {
  createTestApp,
  resetDatabase,
  signUpClinic,
  TestApp,
} from './utils/test-app';

// Africa/Algiers is UTC+1. 2030-01-08 is a Tuesday.
const DAY = '2030-01-08';
const at = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(2030, 0, 8, h - 1, m)).toISOString();
};

describe('Public booking (e2e)', () => {
  let t: TestApp;
  let owner: AuthResponse;
  let slug: string;
  let dentistId: string;
  let serviceId: string;
  const http = () => request(t.app.getHttpServer());
  const as = (req: request.Test) =>
    req.auth(owner.accessToken, { type: 'bearer' });

  const details = {
    firstName: 'Nadia',
    lastName: 'Cherif',
    phone: '0555 66 77 88',
    email: 'nadia@example.com',
  };
  const book = (startsAt: string, extra: Record<string, unknown> = {}) =>
    http()
      .post(`/public/clinics/${slug}/bookings`)
      .send({ serviceId, dentistId, startsAt, ...details, ...extra });

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(t.prisma);
    owner = await signUpClinic(t, 'Cabinet El Djazair', 'owner@a.dz');
    slug = owner.user.organization.slug;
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
            startMinute: 540,
            endMinute: 720,
          })),
        }),
    ).expect(200);
    // No working hours: not offered online.
    await as(
      http()
        .post('/dentists')
        .send({ displayName: 'Dr Sans Horaires', color: '#16a34a' }),
    ).expect(201);
    const service = await as(
      http()
        .post('/services')
        .send({ name: 'Consultation', durationMinutes: 30 }),
    ).expect(201);
    serviceId = service.body.id;
    const archived = await as(
      http()
        .post('/services')
        .send({ name: 'Ancien soin', durationMinutes: 30 }),
    ).expect(201);
    await as(
      http().patch(`/services/${archived.body.id}`).send({ active: false }),
    ).expect(200);
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('shows the clinic, its active services and dentists with hours, without logging in', async () => {
    const res = await http().get(`/public/clinics/${slug}`).expect(200);
    const clinic = res.body as PublicClinicDto;
    expect(clinic).toMatchObject({
      name: 'Cabinet El Djazair',
      slug,
      timezone: 'Africa/Algiers',
    });
    expect(clinic.services).toMatchObject([
      { name: 'Consultation', icon: null },
    ]);
    expect(clinic.dentists.map((d) => d.displayName)).toEqual(['Dr Benali']);
    await http().get('/public/clinics/nope').expect(404);

    const slots = await http()
      .get(`/public/clinics/${slug}/free-slots`)
      .query({ serviceId, dentistId, date: DAY })
      .expect(200);
    expect((slots.body as FreeSlotDto[])[0].startsAt).toBe(at('09:00'));
  });

  it('books a free slot, creates the patient once and shows it to the clinic as online', async () => {
    const res = await book(at('09:00')).expect(201);
    const created = res.body as PublicBookingCreatedDto;
    expect(created.manageToken).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(created.booking).toMatchObject({
      clinic: { slug },
      service: { name: 'Consultation' },
      dentist: { displayName: 'Dr Benali' },
      patientFirstName: 'Nadia',
      startsAt: at('09:00'),
      status: 'PENDING',
      canChange: true,
    });

    // The same phone, typed differently, is the same patient.
    await book(at('10:00'), { phone: '+213555667788', firstName: 'N.' }).expect(
      201,
    );
    const patients = await as(http().get('/patients')).expect(200);
    expect(patients.body.total).toBe(1);
    expect(patients.body.items[0]).toMatchObject({
      firstName: 'Nadia',
      phone: '+213555667788',
      email: 'nadia@example.com',
    });

    const list = await as(
      http()
        .get('/appointments')
        .query({ from: at('00:00'), to: at('23:00') }),
    ).expect(200);
    expect((list.body as AppointmentDto[]).map((a) => a.source)).toEqual([
      'ONLINE',
      'ONLINE',
    ]);
  });

  it('refuses taken, unoffered and invalid slots', async () => {
    await book(at('09:00')).expect(201);
    await book(at('09:00'), { phone: '0770112233' }).expect(409); // taken
    await book(at('09:10'), { phone: '0770112233' }).expect(409); // not a slot
    await book(at('15:00'), { phone: '0770112233' }).expect(409); // outside hours
    await book(at('09:30'), { phone: '12' }).expect(400);
    await http()
      .post('/public/clinics/nope/bookings')
      .send({ serviceId, dentistId, startsAt: at('09:30'), ...details })
      .expect(404);
  });

  it('the manage link shows, reschedules and cancels the booking', async () => {
    const { manageToken } = (await book(at('09:00')).expect(201))
      .body as PublicBookingCreatedDto;
    const link = `/public/bookings/${manageToken}`;

    await http()
      .get('/public/bookings/not-a-real-token-at-all-123')
      .expect(404);
    expect((await http().get(link).expect(200)).body.startsAt).toBe(
      at('09:00'),
    );

    // Someone else takes 11:00.
    await book(at('11:00'), { phone: '0770112233' }).expect(201);
    await http()
      .post(`${link}/reschedule`)
      .send({ startsAt: at('11:00') })
      .expect(409);
    const moved = await http()
      .post(`${link}/reschedule`)
      .send({ startsAt: at('10:30') })
      .expect(200);
    expect(moved.body.startsAt).toBe(at('10:30'));

    const cancelled = await http().post(`${link}/cancel`).expect(200);
    expect(cancelled.body).toMatchObject({
      status: 'CANCELLED',
      canChange: false,
    });
    await http().post(`${link}/cancel`).expect(400);

    // The slot is free again.
    await book(at('10:30'), { phone: '0661987654' }).expect(201);
  });

  it('keeps the WhatsApp choice with the booking, off unless asked for', async () => {
    const plain = (await book(at('09:00')).expect(201))
      .body as PublicBookingCreatedDto;
    expect(plain.booking.whatsappPhone).toBeNull();

    const { manageToken, booking } = (
      await book(at('10:00'), { whatsappPhone: '0770 11 22 33' }).expect(201)
    ).body as PublicBookingCreatedDto;
    expect(booking.whatsappPhone).toBe('+213770112233');
    await book(at('11:00'), { whatsappPhone: '12' }).expect(400);

    // The clinic sees it on that visit only.
    const seen = async () =>
      (
        (
          await as(
            http()
              .get('/appointments')
              .query({ from: at('00:00'), to: at('23:00') }),
          ).expect(200)
        ).body as AppointmentDto[]
      ).map((a) => a.whatsappPhone);
    expect(await seen()).toEqual([null, '+213770112233']);

    // The patient changes it, then turns it off, from the manage link.
    const link = `/public/bookings/${manageToken}`;
    const set = (whatsappPhone: unknown) =>
      http().post(`${link}/whatsapp`).send({ whatsappPhone });
    expect((await set('0661 00 00 01').expect(200)).body.whatsappPhone).toBe(
      '+213661000001',
    );
    await set('').expect(400);
    await set(undefined).expect(400);
    await set(null).expect(200);
    expect(await seen()).toEqual([null, null]);

    await http().post(`${link}/cancel`).expect(200);
    await set('0661 00 00 01').expect(400);
  });

  it(`can't be changed online in the last 2 hours`, async () => {
    const { manageToken, booking } = (await book(at('09:00')).expect(201))
      .body as PublicBookingCreatedDto;
    expect(booking.canChange).toBe(true);
    await t.prisma.appointment.updateMany({
      data: {
        startsAt: new Date(Date.now() + 3_600_000),
        endsAt: new Date(Date.now() + 5_400_000),
      },
    });
    const res = await http().get(`/public/bookings/${manageToken}`).expect(200);
    expect(res.body.canChange).toBe(false);
    await http().post(`/public/bookings/${manageToken}/cancel`).expect(400);
  });
});
