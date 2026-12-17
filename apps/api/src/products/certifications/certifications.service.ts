import { Injectable } from '@nestjs/common';
import type { StoredUpload } from '@nestjs/storage';
import type { AuthUser } from '../../auth/authenticated-user.js';
import { isoDay, toDate, todayIn } from '../../common/dates.js';
import {
  BusinessRuleError,
  NotFoundError,
} from '../../common/errors/domain-errors.js';
import {
  FILE_SUMMARY_FIELDS,
  toFileSummary,
} from '../../files/files.schemas.js';
import { FilesService } from '../../files/files.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  changesOf,
  day,
  type FieldValues,
  valuesOf,
} from '../../audit/audit-changes.js';
import { ProductsService, productEdited } from '../products.service.js';
import { certificationStatus, datesError } from './certification-rules.js';
import type {
  CertificationList,
  CertificationView,
  CreateCertificationFields,
  UpdateCertificationFields,
} from './certifications.schemas.js';

const CERTIFICATION_FIELDS = {
  id: true,
  name: true,
  issuingAuthority: true,
  issueDate: true,
  expiryDate: true,
  file: { select: FILE_SUMMARY_FIELDS },
} as const satisfies Prisma.CertificationSelect;

type CertificationRow = Prisma.CertificationGetPayload<{
  select: typeof CERTIFICATION_FIELDS;
}>;

/**
 * A product's certifications, each with its PDF. Every change is saved at
 * once. A replaced or removed PDF stays stored: a published passport may
 * link to it.
 */
@Injectable()
export class CertificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
    private readonly files: FilesService,
  ) {}

  async list(
    organizationId: string,
    productId: string,
  ): Promise<CertificationList> {
    await this.products.assertLive(organizationId, productId);
    const [rows, today] = await Promise.all([
      this.prisma.certification.findMany({
        where: { productId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: CERTIFICATION_FIELDS,
      }),
      this.today(organizationId),
    ]);
    return { data: rows.map((row) => toView(row, today)) };
  }

  async add(
    user: AuthUser,
    productId: string,
    upload: StoredUpload,
    fields: CreateCertificationFields,
  ): Promise<CertificationView> {
    await this.products.assertLive(user.organizationId, productId);
    const expiryDate = fields.expiryDate ?? null;
    assertDates(fields.issueDate, expiryDate);
    // Read before saving: a failure after the commit would make the request
    // fail, and DiscardFailedUpload would delete the PDF the saved row uses.
    const today = await this.today(user.organizationId);
    const file = await this.files.newFile(user, upload);
    const row = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.file.create({ data: file, select: { id: true } });
      const created = await tx.certification.create({
        data: {
          productId,
          name: fields.name,
          issuingAuthority: fields.issuingAuthority,
          issueDate: toDate(fields.issueDate),
          expiryDate: toDate(expiryDate),
          fileId: saved.id,
        },
        select: CERTIFICATION_FIELDS,
      });
      await productEdited(tx, user, productId, {
        action: 'CERTIFICATION_ADDED',
        details: { name: created.name },
        changes: valuesOf(certificateFields(created), 'added'),
      });
      return created;
    });
    return toView(row, today);
  }

  /**
   * Changes the fields sent and, with a new PDF, the certificate. Sending
   * what's saved already changes nothing, not even the product's "edited" time.
   */
  async update(
    user: AuthUser,
    productId: string,
    certificationId: string,
    upload: StoredUpload | undefined,
    fields: UpdateCertificationFields,
  ): Promise<CertificationView> {
    await this.products.assertLive(user.organizationId, productId);
    const current = await this.find(productId, certificationId);
    const saved = {
      name: current.name,
      issuingAuthority: current.issuingAuthority,
      issueDate: isoDay(current.issueDate),
      expiryDate: isoDay(current.expiryDate),
    };
    const next = {
      name: fields.name ?? saved.name,
      issuingAuthority: fields.issuingAuthority ?? saved.issuingAuthority,
      issueDate: fields.issueDate ?? saved.issueDate,
      expiryDate:
        fields.expiryDate === undefined ? saved.expiryDate : fields.expiryDate,
    };
    assertDates(next.issueDate, next.expiryDate);

    const changes: Prisma.CertificationUncheckedUpdateInput = {};
    if (next.name !== saved.name) changes.name = next.name;
    if (next.issuingAuthority !== saved.issuingAuthority) {
      changes.issuingAuthority = next.issuingAuthority;
    }
    if (next.issueDate !== saved.issueDate) {
      changes.issueDate = toDate(next.issueDate);
    }
    if (next.expiryDate !== saved.expiryDate) {
      changes.expiryDate = toDate(next.expiryDate);
    }
    // Read before saving, as in add().
    const today = await this.today(user.organizationId);
    if (!upload && Object.keys(changes).length === 0) {
      return toView(current, today);
    }

    const file = upload ? await this.files.newFile(user, upload) : null;
    const row = await this.prisma.$transaction(async (tx) => {
      if (file) {
        const stored = await tx.file.create({
          data: file,
          select: { id: true },
        });
        changes.fileId = stored.id;
      }
      const updated = await tx.certification.update({
        where: { id: certificationId },
        data: changes,
        select: CERTIFICATION_FIELDS,
      });
      const before = new Map(certificateFields(current));
      await productEdited(tx, user, productId, {
        action: 'CERTIFICATION_UPDATED',
        details: { name: updated.name },
        changes: changesOf([
          ['name', current.name, updated.name],
          ...certificateFields(updated).map(([field, after]): FieldValues => [
            field,
            before.get(field) ?? null,
            after,
          ]),
        ]),
      });
      return updated;
    });
    return toView(row, today);
  }

  async remove(
    user: AuthUser,
    productId: string,
    certificationId: string,
  ): Promise<void> {
    await this.products.assertLive(user.organizationId, productId);
    const certification = await this.find(productId, certificationId);
    await this.prisma.$transaction(async (tx) => {
      await tx.certification.delete({ where: { id: certificationId } });
      await productEdited(tx, user, productId, {
        action: 'CERTIFICATION_REMOVED',
        details: { name: certification.name },
        changes: valuesOf(certificateFields(certification), 'removed'),
      });
    });
  }

  private async find(
    productId: string,
    certificationId: string,
  ): Promise<CertificationRow> {
    const row = await this.prisma.certification.findFirst({
      where: { id: certificationId, productId },
      select: CERTIFICATION_FIELDS,
    });
    if (!row) throw new NotFoundError('Certification');
    return row;
  }

  /** "Expired" is judged by the calendar where the organization is. */
  private async today(organizationId: string): Promise<string> {
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { timezone: true },
    });
    return todayIn(organization.timezone);
  }
}

/** What "Changed fields" lists for a certificate, besides its name. */
function certificateFields(
  row: CertificationRow,
): (readonly [string, string | null])[] {
  return [
    ['issuing authority', row.issuingAuthority],
    ['issue date', day(isoDay(row.issueDate))],
    ['expiry date', day(isoDay(row.expiryDate))],
    ['certificate', row.file.originalName],
  ];
}

function assertDates(issueDate: string, expiryDate: string | null): void {
  const error = datesError(issueDate, expiryDate);
  if (error) {
    throw new BusinessRuleError(error, [
      { path: 'expiryDate', message: error },
    ]);
  }
}

function toView(row: CertificationRow, today: string): CertificationView {
  const expiryDate = isoDay(row.expiryDate);
  return {
    id: row.id,
    name: row.name,
    issuingAuthority: row.issuingAuthority,
    issueDate: isoDay(row.issueDate),
    expiryDate,
    status: certificationStatus(expiryDate, today),
    file: toFileSummary(row.file),
  };
}
