import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';
import { NotificationsQueue } from '../../src/modules/notifications/notifications.queue';
import { WhatsappQueue } from '../../src/modules/whatsapp/whatsapp.queue';
import {
  MailMessage,
  MailService,
} from '../../src/infrastructure/mail/mail.service';

/** Collects emails instead of sending them. */
export class FakeMailService {
  readonly sent: MailMessage[] = [];
  send(message: MailMessage): Promise<void> {
    this.sent.push(message);
    return Promise.resolve();
  }
}

export interface TestApp {
  app: INestApplication<App>;
  prisma: PrismaService;
  mail: FakeMailService;
}

export async function createTestApp(): Promise<TestApp> {
  const mail = new FakeMailService();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailService)
    .useValue(mail)
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  await app.init();
  // Start each suite with an empty test queue.
  await app.get(NotificationsQueue).queue.obliterate({ force: true });
  await app.get(WhatsappQueue).queue.obliterate({ force: true });
  return { app, prisma: app.get(PrismaService), mail };
}

/** Empties every table, except the plans that come with the migrations. Each suite starts from a clean database. */
export async function resetDatabase(prisma: PrismaService): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'Plan', 'PlatformSettings')`;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}

export const PASSWORD = 'password123';

/** Signs up a new clinic, by default with the plan that has everything; returns its owner's session. */
export async function signUpClinic(
  t: TestApp,
  clinicName: string,
  email: string,
  plan = 'clinique',
): Promise<import('@dentalflow/validation').AuthResponse> {
  const res = await request(t.app.getHttpServer())
    .post('/auth/signup')
    .send({
      clinicName,
      name: `Owner of ${clinicName}`,
      email,
      password: PASSWORD,
      plan,
    })
    .expect(201);
  return res.body;
}

/** Invites someone and accepts the invitation; returns their session. */
export async function addMember(
  t: TestApp,
  owner: import('@dentalflow/validation').AuthResponse,
  email: string,
  role: 'DENTIST' | 'RECEPTIONIST',
  name = email.split('@')[0],
): Promise<import('@dentalflow/validation').AuthResponse> {
  const http = request(t.app.getHttpServer());
  const inv = await http
    .post('/invitations')
    .auth(owner.accessToken, { type: 'bearer' })
    .send({ email, role })
    .expect(201);
  const res = await request(t.app.getHttpServer())
    .post('/invitations/accept')
    .send({ token: inv.body.token, name, password: PASSWORD })
    .expect(200);
  return res.body;
}
