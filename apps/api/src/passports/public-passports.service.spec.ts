import type { ConfigService } from '@nestjs/config';
import type { CacheService } from '../cache/cache.service.js';
import type { Env } from '../config/env.schema.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { PublicPassportsService } from './public-passports.service.js';

const PUBLIC_ID = '7d1f0a52-4c3b-4f1e-9a51-2b8f3c6d9e10';

/** A published passport as the database gives it, with a bare snapshot. */
const ROW = {
  organizationId: 'org-1',
  publicId: PUBLIC_ID,
  status: 'PUBLISHED',
  withdrawnAt: null,
  firstPublishedAt: new Date('2026-09-14T10:00:00Z'),
  organization: { timezone: 'Europe/Rome' },
  currentVersion: {
    version: 1,
    publishedAt: new Date('2026-09-14T10:00:00Z'),
    contentHash: '0'.repeat(64),
    snapshot: {
      schemaVersion: 1,
      organization: {
        name: 'Nordvik',
        website: null,
        brandColor: null,
        logo: null,
      },
      product: {
        name: 'Trail Jacket',
        sku: 'TST-1',
        serialNumber: 'S-1',
        description: null,
        category: 'Apparel',
        productionDate: null,
        originCountry: null,
      },
      coverImage: null,
      gallery: [],
      materials: [],
      sustainability: {
        carbonFootprintKgCo2e: null,
        waterConsumptionLiters: null,
        recycledContentPct: null,
        repairabilityScore: null,
        isRecyclable: null,
      },
      certifications: [],
      documents: [],
    },
  },
};

describe('PublicPassportsService', () => {
  const findUnique = vi.fn();
  // A cache that keeps what it is given, under a revision that doesn't change.
  const values = new Map<string, unknown>();
  const cache = {
    get: (key: string) => Promise.resolve(values.get(key)),
    set: (key: string, value: unknown) => {
      values.set(key, structuredClone(value));
      return Promise.resolve(true);
    },
    revision: () => Promise.resolve('rev-1'),
  } as unknown as CacheService;
  const config = {
    get: () => 'http://localhost:3000',
  } as unknown as ConfigService<Env, true>;
  const prisma = {
    passport: { findUnique },
  } as unknown as PrismaService;
  const service = new PublicPassportsService(prisma, cache, config);

  beforeEach(() => {
    values.clear();
    findUnique.mockReset();
    findUnique.mockResolvedValue(ROW);
  });

  it('says whether the passport came from the cache', async () => {
    const first = await service.view(PUBLIC_ID);
    const second = await service.view(PUBLIC_ID);

    expect(first.cache).toBe('miss');
    expect(second.cache).toBe('hit');
    expect(second.passport).toEqual(first.passport);
    expect(findUnique).toHaveBeenCalledTimes(1);
  });
});
