import { Injectable } from '@nestjs/common';
import type { StoredUpload } from '@nestjs/storage';
import type { AuthUser } from '../../auth/authenticated-user.js';
import { NotFoundError } from '../../common/errors/domain-errors.js';
import {
  FILE_SUMMARY_FIELDS,
  toFileSummary,
} from '../../files/files.schemas.js';
import { FilesService } from '../../files/files.service.js';
import type {
  DocumentKind as DbDocumentKind,
  Prisma,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { changesOf, valuesOf } from '../../audit/audit-changes.js';
import { ProductsService, productEdited } from '../products.service.js';
import {
  DEFAULT_TITLES,
  type DocumentKind,
  type ProductDocumentList,
  type ProductDocumentView,
  type UpdateDocumentBody,
  type UploadDocumentFields,
} from './documents.schemas.js';

const DOCUMENT_FIELDS = {
  id: true,
  kind: true,
  title: true,
  file: { select: FILE_SUMMARY_FIELDS },
} as const satisfies Prisma.ProductDocumentSelect;

type DocumentRow = Prisma.ProductDocumentGetPayload<{
  select: typeof DOCUMENT_FIELDS;
}>;

/**
 * A product's downloads: a user manual, a warranty and a technical datasheet,
 * one PDF each. Uploading and removing take effect at once; a title is edited
 * separately. A replaced or removed PDF stays stored: a published passport
 * may link to it.
 */
@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
    private readonly files: FilesService,
  ) {}

  async list(
    organizationId: string,
    productId: string,
  ): Promise<ProductDocumentList> {
    await this.products.assertLive(organizationId, productId);
    const rows = await this.prisma.productDocument.findMany({
      where: { productId },
      // Postgres sorts an enum in the order its values were declared.
      orderBy: { kind: 'asc' },
      select: DOCUMENT_FIELDS,
    });
    return { data: rows.map(toView) };
  }

  /**
   * Fills the slot, or replaces its PDF. A new document is titled after its
   * slot unless a title is sent; a replaced one keeps its title. Says which
   * it was, for the status code.
   */
  async upload(
    user: AuthUser,
    productId: string,
    upload: StoredUpload,
    fields: UploadDocumentFields,
  ): Promise<{ document: ProductDocumentView; replaced: boolean }> {
    await this.products.assertLive(user.organizationId, productId);
    const file = await this.files.newFile(user, upload);
    const kind = toDbKind(fields.kind);
    const { row, replaced } = await this.prisma.$transaction(async (tx) => {
      const replaced = await tx.productDocument.findUnique({
        where: { productId_kind: { productId, kind } },
        select: DOCUMENT_FIELDS,
      });
      const saved = await tx.file.create({ data: file, select: { id: true } });
      const document = await tx.productDocument.upsert({
        where: { productId_kind: { productId, kind } },
        create: {
          productId,
          kind,
          title: fields.title ?? DEFAULT_TITLES[fields.kind],
          fileId: saved.id,
        },
        update: {
          fileId: saved.id,
          ...(fields.title !== undefined && { title: fields.title }),
        },
        select: DOCUMENT_FIELDS,
      });
      await productEdited(tx, user, productId, {
        action: replaced ? 'DOCUMENT_REPLACED' : 'DOCUMENT_ADDED',
        details: { name: DEFAULT_TITLES[fields.kind] },
        changes: changesOf([
          ['title', replaced?.title ?? null, document.title],
          [
            'file',
            replaced?.file.originalName ?? null,
            document.file.originalName,
          ],
        ]),
      });
      return { row: document, replaced: replaced !== null };
    });
    return { document: toView(row), replaced };
  }

  /** Saving the title that's there changes nothing, not even the product's "edited" time. */
  async update(
    user: AuthUser,
    productId: string,
    documentId: string,
    body: UpdateDocumentBody,
  ): Promise<ProductDocumentView> {
    await this.products.assertLive(user.organizationId, productId);
    const current = await this.find(productId, documentId);
    if (current.title === body.title) return toView(current);
    const row = await this.prisma.$transaction(async (tx) => {
      const document = await tx.productDocument.update({
        where: { id: documentId },
        data: { title: body.title },
        select: DOCUMENT_FIELDS,
      });
      await productEdited(tx, user, productId, {
        action: 'DOCUMENT_UPDATED',
        details: { name: slotName(document) },
        changes: changesOf([['title', current.title, document.title]]),
      });
      return document;
    });
    return toView(row);
  }

  async remove(
    user: AuthUser,
    productId: string,
    documentId: string,
  ): Promise<void> {
    await this.products.assertLive(user.organizationId, productId);
    const document = await this.find(productId, documentId);
    await this.prisma.$transaction(async (tx) => {
      await tx.productDocument.delete({ where: { id: documentId } });
      await productEdited(tx, user, productId, {
        action: 'DOCUMENT_REMOVED',
        details: { name: slotName(document) },
        changes: valuesOf(
          [
            ['title', document.title],
            ['file', document.file.originalName],
          ],
          'removed',
        ),
      });
    });
  }

  private async find(
    productId: string,
    documentId: string,
  ): Promise<DocumentRow> {
    const row = await this.prisma.productDocument.findFirst({
      where: { id: documentId, productId },
      select: DOCUMENT_FIELDS,
    });
    if (!row) throw new NotFoundError('Document');
    return row;
  }
}

/** "Technical datasheet": the slot a document fills. */
function slotName(row: DocumentRow): string {
  return DEFAULT_TITLES[row.kind.toLowerCase() as DocumentKind];
}

/** "technical_datasheet" ↔ TECHNICAL_DATASHEET. */
function toDbKind(kind: DocumentKind): DbDocumentKind {
  return kind.toUpperCase() as DbDocumentKind;
}

function toView(row: DocumentRow): ProductDocumentView {
  return {
    id: row.id,
    kind: row.kind.toLowerCase() as DocumentKind,
    title: row.title,
    file: toFileSummary(row.file),
  };
}
