import { Test } from '@nestjs/testing';
import { healthResponseSchema } from '@dentalflow/validation';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { HealthService } from './health.service';

describe('HealthService', () => {
  const prisma = { ping: jest.fn() };
  const redis = { ping: jest.fn() };
  let service: HealthService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        HealthService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redis },
      ],
    }).compile();
    service = moduleRef.get(HealthService);
  });

  it('reports ok when database and redis answer', async () => {
    prisma.ping.mockResolvedValue(undefined);
    redis.ping.mockResolvedValue(undefined);

    const result = await service.check();

    expect(healthResponseSchema.parse(result)).toEqual(result);
    expect(result.status).toBe('ok');
    expect(result.checks).toEqual({ database: 'up', redis: 'up' });
  });

  it('reports error when a dependency fails', async () => {
    prisma.ping.mockRejectedValue(new Error('connection refused'));
    redis.ping.mockResolvedValue(undefined);

    const result = await service.check();

    expect(result.status).toBe('error');
    expect(result.checks).toEqual({ database: 'down', redis: 'up' });
  });
});
