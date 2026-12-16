import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { todayIn } from '../src/common/dates.js';
import type { Prisma } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { bearerFor, createOrganization } from './support/fixtures.js';

type Headers = { Authorization: string };

/** A real 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

/** Nine hours ahead of UTC all year: its days aren't the server's. */
const TIME_ZONE = 'Asia/Tokyo';
const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;

interface Analytics {
  timeZone: string;
  days: number;
  product: {
    id: string;
    name: string;
    sku: string;
    serialNumber: string;
  } | null;
  scansToday: number;
  lastScanAt: string | null;
  scansThisWeek: number;
  scans: number;
  daily: { date: string; qr: number; direct: number }[];
  dailyAverage: number;
  peak: { date: string; scans: number } | null;
  countriesReached: number;
  topProducts: { id: string; name: string; views: number }[];
  countries: Breakdown;
  browsers: Breakdown;
  operatingSystems: Breakdown;
  languages: Breakdown;
  latestScans: {
    occurredAt: string;
    source: string;
    product: { id: string; name: string };
    country: { code: string; name: string } | null;
    browser: string | null;
    browserVersion: string | null;
    os: string | null;
    osVersion: string | null;
    language: string | null;
  }[];
}

interface Breakdown {
  total: number;
  top: { value: string; label: string; count: number }[];
  others: { values: number; count: number };
  unknown: number;
}

describe('Analytics (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  async function organization() {
    const created = await createOrganization(prisma);
    await prisma.organization.update({
      where: { id: created.id },
      data: { timezone: TIME_ZONE },
    });
    const admin = await bearerFor(app, prisma, created.id, 'ADMIN');
    const category = await prisma.category.create({
      data: { organizationId: created.id, name: 'Apparel' },
    });
    return { id: created.id, admin, categoryId: category.id };
  }

  /** A published product; returns its id and its passport's id. */
  async function published(
    org: { admin: Headers; categoryId: string },
    name: string,
    sku: string,
  ) {
    const created = await http()
      .post('/products')
      .set(org.admin)
      .send({
        name,
        sku,
        serialNumber: `${sku}-001`,
        categoryId: org.categoryId,
        description: 'A 3-layer waterproof shell.',
        productionDate: '2026-09-14',
        originCountryCode: 'PT',
      })
      .expect(201);
    const productId = (created.body as { id: string }).id;
    await http()
      .post(`/products/${productId}/images`)
      .set(org.admin)
      .field('kind', 'cover')
      .attach('file', PNG, { filename: 'front.png', contentType: 'image/png' })
      .expect(201);
    await http()
      .put(`/products/${productId}/sustainability`)
      .set(org.admin)
      .send({
        carbonFootprintKgCo2e: 14.2,
        waterConsumptionLiters: 86,
        recycledContentPct: 76,
        repairabilityScore: 8.4,
        isRecyclable: true,
      })
      .expect(200);
    const response = await http()
      .post(`/products/${productId}/publish`)
      .set(org.admin)
      .expect(200);
    const { publicId } = response.body as { publicId: string };
    const passport = await prisma.passport.findUniqueOrThrow({
      where: { publicId },
    });
    return { productId, passportId: passport.id };
  }

  /** Today's midnight in TIME_ZONE, as Postgres has it. */
  async function localMidnight(): Promise<number> {
    const [row] = await prisma.$queryRaw<{ midnight: Date }[]>`
      SELECT date_trunc('day', now() AT TIME ZONE ${TIME_ZONE}::text)
             AT TIME ZONE ${TIME_ZONE}::text AS midnight`;
    if (!row) throw new Error('No midnight.');
    return row.midnight.getTime();
  }

  const analytics = async (headers: Headers, query = '') =>
    (await http().get(`/analytics${query}`).set(headers).expect(200))
      .body as Analytics;

  it('adds up the scans by the organization’s days', async () => {
    const org = await organization();
    const jacket = await published(
      org,
      'Arctic Trail Shell Jacket',
      'NVK-JKT-2041',
    );
    const backpack = await published(
      org,
      'Fjell 40L Hiking Backpack',
      'NVK-BPK-0408',
    );
    const boot = await published(org, 'Sarek Trekking Boot', 'NVK-BOT-0912');
    // Deleted: its passport is withdrawn, its scans still count.
    await http()
      .delete(`/products/${boot.productId}`)
      .set(org.admin)
      .expect(204);

    const midnight = await localMidnight();
    const at = (offset: number) => new Date(midnight + offset);
    const phone = {
      browser: 'Mobile Safari',
      browserVersion: '18',
      os: 'iOS',
      osVersion: '18.2',
    };
    const events: Prisma.ScanEventCreateManyInput[] = [
      // Today.
      {
        passportId: jacket.passportId,
        source: 'QR' as const,
        occurredAt: at(SECOND),
        countryCode: 'IT',
        language: 'it-IT',
        ...phone,
      },
      {
        passportId: jacket.passportId,
        source: 'DIRECT' as const,
        occurredAt: at(2 * SECOND),
        countryCode: 'AT',
        language: 'de-AT',
        browser: 'Chrome',
        os: 'Windows',
      },
      {
        passportId: boot.passportId,
        source: 'QR' as const,
        occurredAt: at(3 * SECOND),
      },
      // A second before midnight: yesterday, though maybe the same UTC day.
      {
        passportId: jacket.passportId,
        source: 'QR' as const,
        occurredAt: at(-SECOND),
        countryCode: 'IT',
        language: 'it-IT',
        ...phone,
      },
      // The first day of the last 7, and the day before it.
      {
        passportId: backpack.passportId,
        source: 'QR' as const,
        occurredAt: at(-6 * DAY + SECOND),
        countryCode: 'NO',
        language: 'nb-NO',
        ...phone,
      },
      {
        passportId: backpack.passportId,
        source: 'QR' as const,
        occurredAt: at(-6 * DAY - SECOND),
        countryCode: 'NO',
      },
    ].map((event) => ({ ...event, organizationId: org.id }));
    await prisma.scanEvent.createMany({ data: events });

    const week = await analytics(org.admin);
    const today = todayIn(TIME_ZONE);
    expect(week).toMatchObject({
      timeZone: TIME_ZONE,
      days: 7,
      scansToday: 3,
      lastScanAt: at(3 * SECOND).toISOString(),
      scansThisWeek: 5,
      scans: 5,
      dailyAverage: 0.7,
      peak: { date: today, scans: 3 },
      countriesReached: 3,
    });
    expect(week.daily).toHaveLength(7);
    expect(week.daily[6]).toEqual({ date: today, qr: 2, direct: 1 });
    expect(week.daily[5]).toMatchObject({ qr: 1, direct: 0 });
    expect(week.daily[0]).toMatchObject({ qr: 1, direct: 0 });
    expect(
      week.daily.slice(1, 5).every((day) => day.qr + day.direct === 0),
    ).toBe(true);

    // The deleted product's scans count, but it isn't listed.
    expect(week.topProducts).toEqual([
      { id: jacket.productId, name: 'Arctic Trail Shell Jacket', views: 3 },
      { id: backpack.productId, name: 'Fjell 40L Hiking Backpack', views: 1 },
    ]);

    expect(week.countries).toEqual({
      total: 5,
      top: [
        { value: 'IT', label: 'Italy', count: 2 },
        { value: 'AT', label: 'Austria', count: 1 },
        { value: 'NO', label: 'Norway', count: 1 },
      ],
      others: { values: 0, count: 0 },
      unknown: 1,
    });
    expect(week.browsers.top[0]).toEqual({
      value: 'Mobile Safari',
      label: 'Mobile Safari',
      count: 3,
    });
    expect(week.operatingSystems.unknown).toBe(1);
    expect(week.languages.top.map((item) => item.value)).toEqual([
      'it-IT',
      'de-AT',
      'nb-NO',
    ]);

    // Every scan, the latest first, whatever the period.
    expect(week.latestScans).toHaveLength(6);
    expect(week.latestScans[0]).toEqual({
      id: expect.any(String),
      occurredAt: at(3 * SECOND).toISOString(),
      source: 'QR',
      product: { id: boot.productId, name: 'Sarek Trekking Boot' },
      country: null,
      browser: null,
      browserVersion: null,
      os: null,
      osVersion: null,
      language: null,
    });
    expect(week.latestScans[2]).toMatchObject({
      source: 'QR',
      country: { code: 'IT', name: 'Italy' },
      browser: 'Mobile Safari',
      browserVersion: '18',
      os: 'iOS',
      osVersion: '18.2',
      language: 'it-IT',
    });

    // A longer period takes in the older scan; today and the week stay.
    const month = await analytics(org.admin, '?days=30');
    expect(month).toMatchObject({
      days: 30,
      scansToday: 3,
      scansThisWeek: 5,
      scans: 6,
      dailyAverage: 0.2,
    });
    expect(month.daily).toHaveLength(30);
    expect(month.daily[22]).toMatchObject({ qr: 1, direct: 0 });
    expect(month.topProducts[1]).toMatchObject({ views: 2 });
  });

  it('narrows every figure to one product, with productId', async () => {
    const org = await organization();
    const jacket = await published(
      org,
      'Arctic Trail Shell Jacket',
      'NVK-JKT-2041',
    );
    const backpack = await published(
      org,
      'Fjell 40L Hiking Backpack',
      'NVK-BPK-0408',
    );
    const midnight = await localMidnight();
    await prisma.scanEvent.createMany({
      data: [
        {
          passportId: jacket.passportId,
          source: 'QR' as const,
          countryCode: 'IT',
        },
        { passportId: jacket.passportId, source: 'DIRECT' as const },
        {
          passportId: backpack.passportId,
          source: 'QR' as const,
          countryCode: 'NO',
        },
      ].map((event, index) => ({
        ...event,
        organizationId: org.id,
        occurredAt: new Date(midnight + (index + 1) * SECOND),
      })),
    });

    const all = await analytics(org.admin);
    expect(all).toMatchObject({ product: null, scansToday: 3, scans: 3 });

    const one = await analytics(
      org.admin,
      `?days=30&productId=${jacket.productId}`,
    );
    expect(one).toMatchObject({
      days: 30,
      product: {
        id: jacket.productId,
        name: 'Arctic Trail Shell Jacket',
        sku: 'NVK-JKT-2041',
        serialNumber: 'NVK-JKT-2041-001',
      },
      scansToday: 2,
      scansThisWeek: 2,
      scans: 2,
      countriesReached: 1,
      topProducts: [
        { id: jacket.productId, name: 'Arctic Trail Shell Jacket', views: 2 },
      ],
    });
    expect(one.daily.at(-1)).toMatchObject({ qr: 1, direct: 1 });
    expect(one.countries).toMatchObject({ total: 2, unknown: 1 });
    expect(one.latestScans.map((scan) => scan.product.id)).toEqual([
      jacket.productId,
      jacket.productId,
    ]);

    // Never published: a product without scans, not an error.
    const draft = await http()
      .post('/products')
      .set(org.admin)
      .send({
        name: 'Draft Glove',
        sku: 'NVK-GLV-0001',
        serialNumber: 'S-1',
        categoryId: org.categoryId,
      })
      .expect(201);
    const draftId = (draft.body as { id: string }).id;
    const none = await analytics(org.admin, `?productId=${draftId}`);
    expect(none).toMatchObject({
      product: { id: draftId, name: 'Draft Glove' },
      scans: 0,
      lastScanAt: null,
      topProducts: [],
      latestScans: [],
    });

    const other = await organization();
    await http()
      .get(`/analytics?productId=${jacket.productId}`)
      .set(other.admin)
      .expect(404);
    await http().get('/analytics?productId=jacket').set(org.admin).expect(400);
  });

  it('is all zeros before the first scan, for editors too', async () => {
    const org = await organization();
    const editor = await bearerFor(app, prisma, org.id, 'EDITOR');

    const empty = await analytics(editor, '?days=90');
    expect(empty).toMatchObject({
      days: 90,
      scansToday: 0,
      lastScanAt: null,
      scansThisWeek: 0,
      scans: 0,
      dailyAverage: 0,
      peak: null,
      countriesReached: 0,
      topProducts: [],
      latestScans: [],
    });
    expect(empty.daily).toHaveLength(90);
    expect(empty.countries).toEqual({
      total: 0,
      top: [],
      others: { values: 0, count: 0 },
      unknown: 0,
    });
  });

  it('checks the period and the session', async () => {
    const org = await organization();
    const response = await http()
      .get('/analytics?days=14')
      .set(org.admin)
      .expect(400);
    expect(response.body).toMatchObject({
      errors: [{ path: 'days', message: 'Choose 7, 30 or 90 days.' }],
    });
    await http().get('/analytics').expect(401);
  });
});
