import { Test } from '@nestjs/testing';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  // A fake PrismaService: only the one method the controller uses.
  // Dependency injection lets us swap it in, so no real database is needed.
  const queryRaw = vi.fn();
  // A fake Express response: the controller only sets the status code on it.
  const status = vi.fn();
  const response = { status } as unknown as Response;
  let controller: HealthController;

  beforeEach(async () => {
    queryRaw.mockReset();
    status.mockReset();
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: { $queryRaw: queryRaw } },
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
    });
    expect(status).toHaveBeenCalledWith(503);
  });
});
