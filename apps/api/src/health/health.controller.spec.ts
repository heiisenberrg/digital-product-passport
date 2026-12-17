import { Test } from '@nestjs/testing';
import type { Response } from 'express';
import { CacheService } from '../cache/cache.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  // A fake PrismaService: only the one method the controller uses.
  // Dependency injection lets us swap it in, so no real database is needed.
  const queryRaw = vi.fn();
  // A fake cache: the controller only asks for its status.
  const cacheStatus = vi.fn();
  // A fake Express response: the controller only sets the status code on it.
  const status = vi.fn();
  const response = { status } as unknown as Response;
  let controller: HealthController;

  beforeEach(async () => {
    queryRaw.mockReset();
    status.mockReset();
    cacheStatus.mockReset();
    cacheStatus.mockResolvedValue({ state: 'off', latencyMs: null });
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: { $queryRaw: queryRaw } },
        { provide: CacheService, useValue: { status: cacheStatus } },
      ],
    }).compile();
    moduleRef.useLogger(false); // keep the expected "check failed" warning out of test output
    controller = moduleRef.get(HealthController);
  });

  it('reports ok when the database answers', async () => {
    queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    await expect(controller.check(response)).resolves.toEqual({
      status: 'ok',
      database: 'up',
      databaseLatencyMs: expect.any(Number),
      cache: 'off',
      cacheLatencyMs: null,
    });
    expect(status).not.toHaveBeenCalled();
  });

  it('stays 200 when the cache is down: the API serves from the database', async () => {
    queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    cacheStatus.mockResolvedValue({ state: 'down', latencyMs: null });

    await expect(controller.check(response)).resolves.toMatchObject({
      status: 'ok',
      database: 'up',
      cache: 'down',
      cacheLatencyMs: null,
    });
    expect(status).not.toHaveBeenCalled();
  });

  it('answers 503 with database "down" when the query fails', async () => {
    queryRaw.mockRejectedValue(
      new Error('connect ECONNREFUSED 127.0.0.1:5432'),
    );

    await expect(controller.check(response)).resolves.toEqual({
      status: 'error',
      database: 'down',
      databaseLatencyMs: null,
      cache: 'off',
      cacheLatencyMs: null,
    });
    expect(status).toHaveBeenCalledWith(503);
  });

  it('answers database "down" within 2 s when the query hangs', async () => {
    vi.useFakeTimers();
    try {
      // A database that never answers (no refusal): the query just waits.
      queryRaw.mockReturnValue(new Promise(() => {}));
      let answer: unknown;
      void controller.check(response).then((body) => (answer = body));

      await vi.advanceTimersByTimeAsync(2_000);

      // Well inside the status page's 3 s, so it says "database down",
      // not "API unreachable".
      expect(answer).toMatchObject({ status: 'error', database: 'down' });
      expect(status).toHaveBeenCalledWith(503);
    } finally {
      vi.useRealTimers();
    }
  });
});
