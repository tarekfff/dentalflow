import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { healthResponseSchema } from '@dentalflow/validation';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/database/prisma.service';

/**
 * Runs against the real PostgreSQL and Redis from docker compose
 * (`docker compose up -d`), using DATABASE_URL and REDIS_URL from .env.
 */
describe('GET /health (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 200 with database and redis up', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);

    const body = healthResponseSchema.parse(res.body);
    expect(body.status).toBe('ok');
    expect(body.checks).toEqual({ database: 'up', redis: 'up' });
  });

  it('returns 503 when a dependency is down', async () => {
    const prisma = app.get(PrismaService);
    const spy = jest
      .spyOn(prisma, 'ping')
      .mockRejectedValueOnce(new Error('down'));

    const res = await request(app.getHttpServer()).get('/health').expect(503);

    expect(healthResponseSchema.parse(res.body).checks).toEqual({
      database: 'down',
      redis: 'up',
    });
    spy.mockRestore();
  });
});
