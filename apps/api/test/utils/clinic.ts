import request from 'supertest';
import type { AuthResponse } from '@dentalflow/validation';
import { addMember, signUpClinic, TestApp } from './test-app';

export interface TestClinic {
  owner: AuthResponse;
  receptionist: AuthResponse;
  organizationId: string;
  dentistId: string;
  /** "Détartrage", 5000 DA. */
  serviceId: string;
}

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** One request as someone of a clinic. */
export const caller =
  (t: () => TestApp) =>
  (session: AuthResponse, method: Method, path: string, body?: object) => {
    const req = request(t().app.getHttpServer())
      [method](path)
      .auth(session.accessToken, { type: 'bearer' });
    return body ? req.send(body) : req;
  };

/** A clinic with a dentist who works every day, a treatment and a receptionist. */
export async function setUpClinic(
  t: TestApp,
  domain: string,
  plan = 'clinique',
): Promise<TestClinic> {
  const call = caller(() => t);
  const owner = await signUpClinic(
    t,
    `Clinic ${domain}`,
    `owner@${domain}`,
    plan,
  );
  const receptionist = await addMember(
    t,
    owner,
    `desk@${domain}`,
    'RECEPTIONIST',
    'Sofia',
  );
  const dentist = await call(owner, 'post', '/dentists', {
    displayName: 'Dr Benali',
    color: '#0d9488',
  }).expect(201);
  await call(owner, 'put', '/organization/hours', {
    slots: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
      weekday,
      startMinute: 480,
      endMinute: 1080,
    })),
  }).expect(200);
  const service = await call(owner, 'post', '/services', {
    name: 'Détartrage',
    durationMinutes: 30,
    price: 5000,
  }).expect(201);
  return {
    owner,
    receptionist,
    organizationId: owner.user.organization.id,
    dentistId: dentist.body.id,
    serviceId: service.body.id,
  };
}
