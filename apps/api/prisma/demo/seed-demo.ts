import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { todayIn, toDate } from '../../src/common/dates.js';
import type {
  Prisma,
  PrismaClient,
} from '../../src/generated/prisma/client.js';
import { contentHash } from '../../src/passports/content-hash.js';
import {
  buildSnapshot,
  DRAFT_FIELDS,
  ISSUER_FIELDS,
} from '../../src/passports/passport-snapshot.js';
import { publishReadiness } from '../../src/passports/publish-readiness.js';
import {
  DEMO_PRODUCTS,
  type DemoProduct,
  type DocumentKind,
  SCANS_PER_DAY,
  type Stage,
} from '../data/demo.js';
import { placeholderPdf, placeholderPng } from './files.js';
import { demoScans, type ScannedPassport, seededRandom } from './scans.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** A file put in storage, waiting for its `files` row. */
interface StoredFile {
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}

interface Planned {
  demo: DemoProduct;
  productId: string;
  name: string;
  images: {
    file: StoredFile;
    kind: 'COVER' | 'GALLERY';
    altText: string;
    sortOrder: number | null;
    stage: Stage;
  }[];
  certifications: {
    file: StoredFile;
    name: string;
    issuingAuthority: string;
    issueDate: string;
    expiryDate: string | null;
    stage: Stage;
  }[];
  documents: {
    file: StoredFile;
    kind: DocumentKind;
    title: string;
    stage: Stage;
  }[];
}

/** "Arctic Trail Shell Jacket" → "arctic-trail-shell-jacket", for file names. */
function slug(text: string): string {
  return text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** "2026-11-17" → "17 Nov 2026". */
function longDay(day: string): string {
  const [year, month, date] = day.split('-');
  return `${Number(date)} ${MONTHS[Number(month) - 1] ?? ''} ${year}`;
}

/** Writes the bytes where the app's LocalDisk keeps uploads, under a key like the app's. */
async function store(
  uploadsDir: string,
  prefix: 'images' | 'pdfs',
  originalName: string,
  mimeType: string,
  bytes: Buffer,
): Promise<StoredFile> {
  const extension = prefix === 'images' ? '.png' : '.pdf';
  const storageKey = `${prefix}/${randomUUID()}${extension}`;
  const path = join(uploadsDir, storageKey);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
  return {
    storageKey,
    originalName,
    mimeType,
    sizeBytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
}

/**
 * The demo, for an organization that hasn't published yet: the sample
 * products get placeholder pictures, certificates and documents, eight are
 * published (the jacket three times) on dates in the past, and their
 * passports get about 600 scans over the last 14 days. Pictures,
 * certificates and documents go only to a product that has none of that kind.
 * Once anything has been published, the demo leaves the organization alone.
 */
export async function seedDemo(
  prisma: PrismaClient,
  options: {
    organizationId: string;
    adminId: string;
    /** Where uploads are stored: the app's UPLOADS_DIR, resolved. */
    uploadsDir: string;
    now?: Date;
  },
): Promise<void> {
  const { organizationId, adminId, uploadsDir } = options;
  const now = options.now ?? new Date();

  const published = await prisma.passport.count({ where: { organizationId } });
  if (published > 0) {
    console.log('demo: kept, the organization has published already');
    return;
  }

  const organization = await prisma.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { ...ISSUER_FIELDS, timezone: true },
  });
  const found = await prisma.product.findMany({
    where: {
      organizationId,
      deletedAt: null,
      OR: DEMO_PRODUCTS.map(({ sku, serialNumber }) => ({ sku, serialNumber })),
    },
    select: {
      id: true,
      name: true,
      sku: true,
      serialNumber: true,
      _count: {
        select: { images: true, certifications: true, documents: true },
      },
    },
  });
  const byKey = new Map(
    found.map((product) => [`${product.sku}/${product.serialNumber}`, product]),
  );

  // The files go to storage first: one the transaction then doesn't use is harmless.
  const plans: Planned[] = [];
  for (const demo of DEMO_PRODUCTS) {
    const product = byKey.get(`${demo.sku}/${demo.serialNumber}`);
    if (!product) {
      console.log(`demo: no ${demo.sku} to fill in`);
      continue;
    }
    const plan: Planned = {
      demo,
      productId: product.id,
      name: product.name,
      images: [],
      certifications: [],
      documents: [],
    };
    const base = slug(product.name);

    if (product._count.images === 0) {
      const pictures = [
        ...(demo.cover ? [{ ...demo.cover, kind: 'COVER' as const }] : []),
        ...demo.gallery.map((image) => ({
          ...image,
          kind: 'GALLERY' as const,
        })),
      ];
      let gallery = 0;
      for (const picture of pictures) {
        const sortOrder = picture.kind === 'GALLERY' ? gallery : null;
        if (picture.kind === 'GALLERY') gallery += 1;
        const name =
          picture.kind === 'COVER'
            ? `${base}-cover.png`
            : `${base}-${gallery}.png`;
        plan.images.push({
          file: await store(
            uploadsDir,
            'images',
            name,
            'image/png',
            placeholderPng(picture.color),
          ),
          kind: picture.kind,
          altText: picture.altText,
          sortOrder,
          stage: picture.stage,
        });
      }
    }

    if (product._count.certifications === 0) {
      for (const certification of demo.certifications) {
        const validity = certification.expiryDate
          ? `Valid from ${longDay(certification.issueDate)} to ${longDay(certification.expiryDate)}`
          : `Valid from ${longDay(certification.issueDate)}, with no expiry date`;
        const bytes = placeholderPdf(certification.name, [
          `Issued by ${certification.issuingAuthority}`,
          `To ${organization.name}, for ${product.name} (${product.sku})`,
          validity,
          '',
          'A placeholder made by the DPP Studio demo seed: not a real certificate.',
        ]);
        plan.certifications.push({
          ...certification,
          file: await store(
            uploadsDir,
            'pdfs',
            `${slug(certification.name)}.pdf`,
            'application/pdf',
            bytes,
          ),
        });
      }
    }

    if (product._count.documents === 0) {
      for (const document of demo.documents) {
        const bytes = placeholderPdf(document.title, [
          `${product.name} · ${product.sku}`,
          organization.name,
          '',
          'A placeholder made by the DPP Studio demo seed.',
        ]);
        plan.documents.push({
          ...document,
          file: await store(
            uploadsDir,
            'pdfs',
            `${base}-${slug(document.title)}.pdf`,
            'application/pdf',
            bytes,
          ),
        });
      }
    }
    plans.push(plan);
  }

  const today = todayIn(organization.timezone, now);
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY);

  await prisma.$transaction(
    async (tx) => {
      const scanned: ScannedPassport[] = [];

      for (const plan of plans) {
        const { demo, productId } = plan;
        const created = daysAgo(demo.createdDaysAgo);
        const newFile = (file: StoredFile, at: Date) =>
          tx.file.create({
            data: {
              ...file,
              organizationId,
              uploadedById: adminId,
              createdAt: at,
            },
            select: { id: true },
          });
        let passportId: string | null = null;
        let version = 0;
        let lastPublish: Date | null = null;

        for (
          let stage = 1;
          stage <= Math.max(demo.publishedDaysAgo.length, 1);
          stage += 1
        ) {
          const publishDaysAgo = demo.publishedDaysAgo[stage - 1];
          const publishAt =
            publishDaysAgo === undefined ? null : daysAgo(publishDaysAgo);
          // Added the day before the publish they came with.
          const addedAt = publishAt
            ? new Date(publishAt.getTime() - DAY)
            : new Date(created.getTime() + HOUR);

          for (const image of plan.images.filter(
            (item) => item.stage === stage,
          )) {
            const file = await newFile(image.file, addedAt);
            await tx.productImage.create({
              data: {
                productId,
                fileId: file.id,
                kind: image.kind,
                altText: image.altText,
                sortOrder: image.sortOrder,
                createdAt: addedAt,
              },
            });
          }
          for (const certification of plan.certifications.filter(
            (item) => item.stage === stage,
          )) {
            const file = await newFile(certification.file, addedAt);
            await tx.certification.create({
              data: {
                productId,
                fileId: file.id,
                name: certification.name,
                issuingAuthority: certification.issuingAuthority,
                issueDate: toDate(certification.issueDate),
                expiryDate: toDate(certification.expiryDate),
                createdAt: addedAt,
                updatedAt: addedAt,
              },
            });
          }
          for (const document of plan.documents.filter(
            (item) => item.stage === stage,
          )) {
            const file = await newFile(document.file, addedAt);
            await tx.productDocument.create({
              data: {
                productId,
                fileId: file.id,
                kind: document.kind,
                title: document.title,
                createdAt: addedAt,
                updatedAt: addedAt,
              },
            });
          }

          if (!publishAt) continue;
          // Published as the app would: a snapshot of what's saved, if it's ready.
          const row = await tx.product.findUniqueOrThrow({
            where: { id: productId },
            select: DRAFT_FIELDS,
          });
          const snapshot = buildSnapshot(row, organization);
          if (!publishReadiness(snapshot, today).ready) {
            console.log(`demo: left ${plan.name} unpublished, it isn't ready`);
            break;
          }
          if (!passportId) {
            const passport = await tx.passport.create({
              data: {
                organizationId,
                productId,
                firstPublishedAt: publishAt,
                createdAt: publishAt,
              },
              select: { id: true },
            });
            passportId = passport.id;
            scanned.push({
              id: passport.id,
              weight: demo.scanWeight,
              firstPublishedAt: publishAt,
            });
          }
          version += 1;
          const saved = await tx.passportVersion.create({
            data: {
              passportId,
              version,
              snapshot: snapshot as unknown as Prisma.InputJsonObject,
              contentHash: contentHash(snapshot),
              publishedById: adminId,
              publishedAt: publishAt,
            },
            select: { id: true },
          });
          await tx.passport.update({
            where: { id: passportId },
            data: { currentVersionId: saved.id, updatedAt: publishAt },
          });
          lastPublish = publishAt;
        }

        // Created back then; last edited when last published (nothing waits to publish).
        await tx.product.update({
          where: { id: productId },
          data: {
            createdAt: created,
            updatedAt: lastPublish ?? new Date(created.getTime() + HOUR),
            updatedById: adminId,
            ...(lastPublish && { status: 'PUBLISHED' as const }),
          },
        });
        console.log(
          `demo: ${plan.name}: ${version > 0 ? `published, version ${version}` : 'a draft'}`,
        );
      }

      // The organization's local midnights, oldest first, today's last.
      const days = SCANS_PER_DAY.length;
      const starts = await tx.$queryRaw<{ start: Date }[]>`
        SELECT d::date::timestamp AT TIME ZONE ${organization.timezone}::text AS start
        FROM generate_series(
          (${now}::timestamptz AT TIME ZONE ${organization.timezone}::text)::date - ${days - 1}::int,
          (${now}::timestamptz AT TIME ZONE ${organization.timezone}::text)::date,
          interval '1 day'
        ) AS d
        ORDER BY 1`;
      const events = demoScans({
        organizationId,
        passports: scanned,
        dayStarts: starts.map((row) => row.start),
        now,
        random: seededRandom(2041),
      });
      await tx.scanEvent.createMany({ data: events });
      console.log(`demo: ${events.length} scans over ${days} days`);
    },
    { maxWait: 10_000, timeout: 120_000 },
  );
}
