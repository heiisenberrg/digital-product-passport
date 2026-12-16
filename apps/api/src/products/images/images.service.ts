import { Injectable } from '@nestjs/common';
import type { StoredUpload } from '@nestjs/storage';
import type { AuthUser } from '../../auth/authenticated-user.js';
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
import { changesOf, valuesOf } from '../../audit/audit-changes.js';
import { ProductsService, productEdited } from '../products.service.js';
import {
  IMAGE_LIMITS,
  type ProductImagesView,
  type ProductImageView,
  type ReorderImagesBody,
  type UpdateImageBody,
  type UploadImageFields,
} from './images.schemas.js';

const IMAGE_FIELDS = {
  id: true,
  kind: true,
  altText: true,
  file: { select: FILE_SUMMARY_FIELDS },
} as const satisfies Prisma.ProductImageSelect;

type ImageRow = Prisma.ProductImageGetPayload<{
  select: typeof IMAGE_FIELDS;
}>;

/**
 * A product's cover and gallery. Uploading and removing take effect at once;
 * alt text and the gallery order are edited separately. Removing an image
 * deletes the row but keeps the file: a published passport may show it.
 */
@Injectable()
export class ImagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
    private readonly files: FilesService,
  ) {}

  async list(
    organizationId: string,
    productId: string,
  ): Promise<ProductImagesView> {
    await this.products.assertLive(organizationId, productId);
    const rows = await this.prisma.productImage.findMany({
      where: { productId },
      orderBy: { sortOrder: 'asc' },
      select: IMAGE_FIELDS,
    });
    const cover = rows.find((row) => row.kind === 'COVER');
    return {
      cover: cover ? toView(cover) : null,
      gallery: rows.filter((row) => row.kind === 'GALLERY').map(toView),
    };
  }

  /** A new cover replaces the current one; a gallery image goes last. */
  async add(
    user: AuthUser,
    productId: string,
    upload: StoredUpload,
    fields: UploadImageFields,
  ): Promise<ProductImageView> {
    await this.products.assertLive(user.organizationId, productId);
    const file = await this.files.newFile(user, upload);
    const row = await this.prisma.$transaction(async (tx) => {
      let sortOrder: number | null = null;
      let replaced: ImageRow | null = null;
      if (fields.kind === 'cover') {
        replaced = await tx.productImage.findFirst({
          where: { productId, kind: 'COVER' },
          select: IMAGE_FIELDS,
        });
        await tx.productImage.deleteMany({
          where: { productId, kind: 'COVER' },
        });
      } else {
        const gallery = await tx.productImage.aggregate({
          where: { productId, kind: 'GALLERY' },
          _count: true,
          _max: { sortOrder: true },
        });
        if (gallery._count >= IMAGE_LIMITS.gallery) throw galleryFull();
        sortOrder = (gallery._max.sortOrder ?? -1) + 1;
      }
      const saved = await tx.file.create({ data: file, select: { id: true } });
      const image = await tx.productImage.create({
        data: {
          productId,
          fileId: saved.id,
          kind: fields.kind === 'cover' ? 'COVER' : 'GALLERY',
          altText: blankToNull(fields.altText),
          sortOrder,
        },
        select: IMAGE_FIELDS,
      });
      await productEdited(tx, user, productId, {
        action: replaced ? 'IMAGE_REPLACED' : 'IMAGE_ADDED',
        details: imageDetails(image),
        changes: changesOf([
          [
            'file',
            replaced?.file.originalName ?? null,
            image.file.originalName,
          ],
          ['alt text', replaced?.altText ?? null, image.altText],
        ]),
      });
      return image;
    });
    return toView(row);
  }

  /** Saving the alt text that's there changes nothing, not even the product's "edited" time. */
  async update(
    user: AuthUser,
    productId: string,
    imageId: string,
    body: UpdateImageBody,
  ): Promise<ProductImageView> {
    await this.products.assertLive(user.organizationId, productId);
    const current = await this.find(productId, imageId);
    const altText = blankToNull(body.altText);
    if (current.altText === altText) return toView(current);
    const row = await this.prisma.$transaction(async (tx) => {
      const image = await tx.productImage.update({
        where: { id: imageId },
        data: { altText },
        select: IMAGE_FIELDS,
      });
      await productEdited(tx, user, productId, {
        action: 'IMAGE_UPDATED',
        details: imageDetails(image),
        changes: changesOf([['alt text', current.altText, image.altText]]),
      });
      return image;
    });
    return toView(row);
  }

  async remove(
    user: AuthUser,
    productId: string,
    imageId: string,
  ): Promise<void> {
    await this.products.assertLive(user.organizationId, productId);
    const image = await this.find(productId, imageId);
    await this.prisma.$transaction(async (tx) => {
      await tx.productImage.delete({ where: { id: imageId } });
      await productEdited(tx, user, productId, {
        action: 'IMAGE_REMOVED',
        details: imageDetails(image),
        changes: valuesOf(
          [
            ['file', image.file.originalName],
            ['alt text', image.altText],
          ],
          'removed',
        ),
      });
    });
  }

  /** Sends back the whole set, in the new order. */
  async reorder(
    user: AuthUser,
    productId: string,
    body: ReorderImagesBody,
  ): Promise<ProductImagesView> {
    await this.products.assertLive(user.organizationId, productId);
    const gallery = await this.prisma.productImage.findMany({
      where: { productId, kind: 'GALLERY' },
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        sortOrder: true,
        file: { select: { originalName: true } },
      },
    });
    const current = gallery.map((image) => image.id);
    const error = orderError(current, body.imageIds);
    if (error) {
      throw new BusinessRuleError(error, [
        { path: 'imageIds', message: error },
      ]);
    }
    if (current.some((id, index) => id !== body.imageIds[index])) {
      // Positions are unique, so move every image past the current ones
      // first: no two ever share a position on the way.
      const past =
        Math.max(...gallery.map((image) => image.sortOrder ?? 0)) + 1;
      await this.prisma.$transaction(async (tx) => {
        for (const [index, id] of body.imageIds.entries()) {
          await tx.productImage.update({
            where: { id },
            data: { sortOrder: past + index },
          });
        }
        for (const [index, id] of body.imageIds.entries()) {
          await tx.productImage.update({
            where: { id },
            data: { sortOrder: index },
          });
        }
        const fileOf = new Map(
          gallery.map((image) => [image.id, image.file.originalName]),
        );
        const order = (ids: readonly string[]) =>
          ids.map((id) => fileOf.get(id)).join(', ');
        await productEdited(tx, user, productId, {
          action: 'IMAGES_REORDERED',
          details: { image: 'gallery' },
          changes: changesOf([['order', order(current), order(body.imageIds)]]),
        });
      });
    }
    return this.list(user.organizationId, productId);
  }

  private async find(productId: string, imageId: string): Promise<ImageRow> {
    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
      select: IMAGE_FIELDS,
    });
    if (!image) throw new NotFoundError('Image');
    return image;
  }
}

/**
 * Why a new gallery order can't be saved, or null when it can: it must list
 * every gallery image exactly once (an image added or removed meanwhile, in
 * another tab, makes the editor's list stale).
 */
export function orderError(
  current: readonly string[],
  sent: readonly string[],
): string | null {
  const unique = new Set(sent);
  const complete =
    unique.size === sent.length &&
    sent.length === current.length &&
    current.every((id) => unique.has(id));
  return complete
    ? null
    : 'The gallery changed since you opened it. Reload to see it, then try again.';
}

function galleryFull(): BusinessRuleError {
  const message = `A gallery can have up to ${IMAGE_LIMITS.gallery} images. Remove one to add another.`;
  return new BusinessRuleError(message, [{ path: 'file', message }]);
}

function blankToNull(text: string | null | undefined): string | null {
  const trimmed = text?.trim();
  return trimmed ? trimmed : null;
}

/** Which picture an entry is about, and its file. */
function imageDetails(row: ImageRow) {
  return {
    image: row.kind === 'COVER' ? ('cover' as const) : ('gallery' as const),
    name: row.file.originalName,
  };
}

function toView(row: ImageRow): ProductImageView {
  return {
    id: row.id,
    kind: row.kind === 'COVER' ? 'cover' : 'gallery',
    altText: row.altText,
    file: toFileSummary(row.file),
  };
}
