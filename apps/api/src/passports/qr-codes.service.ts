import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ConflictError,
  GoneError,
  NotFoundError,
} from '../common/errors/domain-errors.js';
import type { Env } from '../config/env.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type QrFormat, renderQr, scanUrl } from './qr-code.js';

export interface QrFile {
  contentType: string;
  body: Buffer;
  /** "NVK-JKT-2041-qr.png": the product's SKU, safe in a file name. */
  filename: string;
}

/**
 * QR codes of published passports, made when asked rather than stored: the
 * code is a pure function of the public base URL and the passport ID, which
 * never changes, so the same code comes back every time.
 */
@Injectable()
export class QrCodesService {
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.publicBaseUrl = config.get('PUBLIC_BASE_URL', { infer: true });
  }

  /**
   * A product's code, for the back office: 409 until its first publish. A
   * deleted product keeps its code if it was published: its withdrawn
   * passport is still on the Passports page, and the code is still printed.
   */
  async forProduct(
    organizationId: string,
    productId: string,
    format: QrFormat,
    forPrint: boolean,
  ): Promise<QrFile> {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, organizationId },
      select: {
        sku: true,
        deletedAt: true,
        passport: { select: { publicId: true, currentVersionId: true } },
      },
    });
    const published = Boolean(product?.passport?.currentVersionId);
    if (!product || (product.deletedAt && !published)) {
      throw new NotFoundError('Product');
    }
    if (!product.passport || !published) {
      throw new ConflictError(
        'Publish the product first: its QR code is created on first publish.',
      );
    }
    return this.render(
      product.passport.publicId,
      format,
      forPrint,
      product.sku,
    );
  }

  /** The code on the public page itself: 404 for an unknown passport, 410 once withdrawn. */
  async forPassport(publicId: string): Promise<QrFile> {
    const passport = await this.prisma.passport.findUnique({
      where: { publicId },
      select: { status: true, currentVersionId: true },
    });
    if (!passport?.currentVersionId) throw new NotFoundError('Passport');
    if (passport.status === 'WITHDRAWN') {
      throw new GoneError('This passport was withdrawn.');
    }
    return this.render(publicId, 'svg', false, 'passport');
  }

  /** Where a scan of the code lands. */
  passportPage(publicId: string): string {
    return `${this.publicBaseUrl}/passport/${publicId}?src=qr`;
  }

  private async render(
    publicId: string,
    format: QrFormat,
    forPrint: boolean,
    name: string,
  ): Promise<QrFile> {
    const { contentType, body } = await renderQr(
      scanUrl(this.publicBaseUrl, publicId),
      format,
      forPrint ? 4 : 2,
    );
    return {
      contentType,
      body: typeof body === 'string' ? Buffer.from(body) : body,
      filename: `${safeName(name)}-qr.${format}`,
    };
  }
}

/** Letters, digits, dot, dash and underscore; anything else becomes a dash. */
function safeName(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'qr';
}
