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
/** A minimal PDF: the type is detected from the leading "%PDF-". */
const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj << /Type /Catalog /Title (Certificate) >> endobj\n' +
    'trailer << /Root 1 0 R >>\n%%EOF\n',
);

/** Nine hours ahead of UTC all year: its days aren't the server's. */
const TIME_ZONE = 'Asia/Tokyo';
const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;

const ALL_FIGURES = {
  carbonFootprintKgCo2e: 14.2,
  waterConsumptionLiters: 86,
  recycledContentPct: 76,
  repairabilityScore: 8.4,
  isRecyclable: true,
};

interface Dashboard {
  timeZone: string;
  products: { total: number; addedThisMonth: number };
  passports: { live: number; created: number; withdrawn: number };
  views: {
    total: number;
    thisWeek: number;
    previousWeek: number;
    today: number;
  };
  week: { date: string; qr: number; direct: number }[];
  topProducts: { id: string; name: string; views: number }[];
  attention: {
    expiredCertifications: {
      id: string;
      name: string;
      expiryDate: string;
      product: { id: string; name: string };
    }[];
    draftsMissingSustainability: { id: string; name: string }[];
  };
}

describe('Dashboard (e2e)', () => {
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

  type Org = Awaited<ReturnType<typeof organization>>;

  async function draft(org: Org, name: string, sku: string): Promise<string> {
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
    return (created.body as { id: string }).id;
  }

  async function sustainability(
    org: Org,
    productId: string,
    figures: Record<string, number | boolean | null>,
  ) {
    await http()
      .put(`/products/${productId}/sustainability`)
      .set(org.admin)
      .send(figures)
      .expect(200);
  }

  /** A published product; returns its id and its passport's id. */
  async function published(org: Org, name: string, sku: string) {
    const productId = await draft(org, name, sku);
    await http()
      .post(`/products/${productId}/images`)
      .set(org.admin)
      .field('kind', 'cover')
      .attach('file', PNG, { filename: 'front.png', contentType: 'image/png' })
      .expect(201);
    await sustainability(org, productId, ALL_FIGURES);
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

  async function certify(
    org: Org,
    productId: string,
    name: string,
    issueDate: string,
    expiryDate: string,
  ) {
    let call = http()
      .post(`/products/${productId}/certifications`)
      .set(org.admin);
    const fields = {
      name,
      issuingAuthority: 'OEKO-TEX',
      issueDate,
      expiryDate,
    };
    for (const [field, value] of Object.entries(fields)) {
      call = call.field(field, value);
    }
    await call
      .attach('file', PDF, {
        filename: 'certificate.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);
  }

  /** Today's midnight and this month's first in TIME_ZONE, as Postgres has them. */
  async function localStarts(): Promise<{ midnight: number; month: Date }> {
    const [row] = await prisma.$queryRaw<{ midnight: Date; month: Date }[]>`
      SELECT date_trunc('day', now() AT TIME ZONE ${TIME_ZONE}::text)
               AT TIME ZONE ${TIME_ZONE}::text AS midnight,
             date_trunc('month', now() AT TIME ZONE ${TIME_ZONE}::text)
               AT TIME ZONE ${TIME_ZONE}::text AS month`;
    if (!row) throw new Error('No midnight.');
    return { midnight: row.midnight.getTime(), month: row.month };
  }

  const dashboard = async (headers: Headers) =>
    (await http().get('/dashboard').set(headers).expect(200)).body as Dashboard;

  it('sums up the catalogue, the passports and their views', async () => {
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

    // Drafts: none, some and all of the sustainability figures.
    const parka = await draft(org, 'Lofoten Down Parka', 'NVK-PRK-1102');
    const bottle = await draft(org, 'Vidda Insulated Bottle', 'NVK-BTL-0305');
    await sustainability(org, bottle, { ...ALL_FIGURES, isRecyclable: null });
    const pants = await draft(org, 'Ramsau Rain Pants', 'NVK-PNT-0711');
    await sustainability(org, pants, ALL_FIGURES);
    const gone = await draft(org, 'Tromsø Fleece', 'NVK-FLC-0101');

    // Expired, the most recent first; a valid one and a deleted product's aren't listed.
    await certify(
      org,
      jacket.productId,
      'OEKO-TEX Standard 100',
      '2019-06-10',
      '2020-06-09',
    );
    await certify(
      org,
      backpack.productId,
      'bluesign',
      '2020-01-01',
      '2021-03-31',
    );
    await certify(org, backpack.productId, 'GRS', '2026-06-10', '2099-06-09');
    await certify(
      org,
      boot.productId,
      'Leather Working Group',
      '2019-01-01',
      '2020-01-01',
    );

    // Deleted: the boot's passport is withdrawn, its scans still count.
    for (const id of [boot.productId, gone]) {
      await http().delete(`/products/${id}`).set(org.admin).expect(204);
    }

    const { midnight, month } = await localStarts();
    // Created before this month started, where the organization is.
    await prisma.product.update({
      where: { id: parka },
      data: { createdAt: new Date(month.getTime() - SECOND) },
    });

    const at = (offset: number) => new Date(midnight + offset);
    const events: Prisma.ScanEventCreateManyInput[] = [
      // Today.
      {
        passportId: jacket.passportId,
        source: 'QR' as const,
        occurredAt: at(SECOND),
      },
      {
        passportId: jacket.passportId,
        source: 'DIRECT' as const,
        occurredAt: at(2 * SECOND),
      },
      // Yesterday, and the first of the last 7 days.
      {
        passportId: jacket.passportId,
        source: 'QR' as const,
        occurredAt: at(-SECOND),
      },
      {
        passportId: backpack.passportId,
        source: 'QR' as const,
        occurredAt: at(-6 * DAY + SECOND),
      },
      // The 7 days before: their first and last seconds.
      {
        passportId: backpack.passportId,
        source: 'QR' as const,
        occurredAt: at(-6 * DAY - SECOND),
      },
      {
        passportId: boot.passportId,
        source: 'QR' as const,
        occurredAt: at(-13 * DAY + SECOND),
      },
      // Before both weeks.
      {
        passportId: boot.passportId,
        source: 'QR' as const,
        occurredAt: at(-13 * DAY - SECOND),
      },
    ].map((event) => ({ ...event, organizationId: org.id }));
    await prisma.scanEvent.createMany({ data: events });

    const body = await dashboard(org.admin);
    expect(body).toMatchObject({
      timeZone: TIME_ZONE,
      products: { total: 5, addedThisMonth: 4 },
      passports: { live: 2, created: 3, withdrawn: 1 },
      views: { total: 7, thisWeek: 4, previousWeek: 2, today: 2 },
    });

    expect(body.week).toHaveLength(7);
    expect(body.week[6]).toEqual({
      date: todayIn(TIME_ZONE),
      qr: 1,
      direct: 1,
    });
    expect(body.week[5]).toMatchObject({ qr: 1, direct: 0 });
    expect(body.week[0]).toMatchObject({ qr: 1, direct: 0 });

    // Ever; the deleted boot isn't listed.
    expect(body.topProducts).toEqual([
      { id: jacket.productId, name: 'Arctic Trail Shell Jacket', views: 3 },
      { id: backpack.productId, name: 'Fjell 40L Hiking Backpack', views: 2 },
    ]);

    expect(body.attention.expiredCertifications).toEqual([
      {
        id: expect.any(String),
        name: 'bluesign',
        expiryDate: '2021-03-31',
        product: { id: backpack.productId, name: 'Fjell 40L Hiking Backpack' },
      },
      {
        id: expect.any(String),
        name: 'OEKO-TEX Standard 100',
        expiryDate: '2020-06-09',
        product: { id: jacket.productId, name: 'Arctic Trail Shell Jacket' },
      },
    ]);
    expect(body.attention.draftsMissingSustainability).toEqual([
      { id: parka, name: 'Lofoten Down Parka' },
      { id: bottle, name: 'Vidda Insulated Bottle' },
    ]);

    // A product gone from the catalogue isn't live, even with its passport
    // left active (the app always withdraws it; this skips the app).
    await prisma.product.update({
      where: { id: backpack.productId },
      data: { deletedAt: new Date() },
    });
    expect((await dashboard(org.admin)).passports).toEqual({
      live: 1,
      created: 3,
      withdrawn: 2,
    });
  });

  it('is all zeros for a new organization, for editors too', async () => {
    const org = await organization();
    const editor = await bearerFor(app, prisma, org.id, 'EDITOR');

    const empty = await dashboard(editor);
    expect(empty).toMatchObject({
      products: { total: 0, addedThisMonth: 0 },
      passports: { live: 0, created: 0, withdrawn: 0 },
      views: { total: 0, thisWeek: 0, previousWeek: 0, today: 0 },
      topProducts: [],
      attention: { expiredCertifications: [], draftsMissingSustainability: [] },
    });
    expect(empty.week).toHaveLength(7);
    expect(empty.week.every((day) => day.qr + day.direct === 0)).toBe(true);
  });

  it('needs a session', async () => {
    await http().get('/dashboard').expect(401);
  });
});
