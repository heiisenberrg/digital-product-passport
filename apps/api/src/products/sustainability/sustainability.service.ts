import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../auth/authenticated-user.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { figureChanges } from '../../audit/audit-changes.js';
import { ProductsService, productEdited } from '../products.service.js';
import type {
  SaveSustainabilityBody,
  SustainabilityView,
} from './sustainability.schemas.js';

const SUSTAINABILITY_FIELDS = {
  carbonFootprintKgCo2e: true,
  waterConsumptionLiters: true,
  recycledContentPct: true,
  repairabilityScore: true,
  isRecyclable: true,
} as const satisfies Prisma.ProductSustainabilitySelect;

type SustainabilityRow = Prisma.ProductSustainabilityGetPayload<{
  select: typeof SUSTAINABILITY_FIELDS;
}>;

const FIGURES = [
  'carbonFootprintKgCo2e',
  'waterConsumptionLiters',
  'recycledContentPct',
  'repairabilityScore',
] as const;

/**
 * A product's five sustainability figures, saved together. The row is created
 * on the first save; until then every figure reads as null.
 */
@Injectable()
export class SustainabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
  ) {}

  async get(
    organizationId: string,
    productId: string,
  ): Promise<SustainabilityView> {
    await this.products.assertLive(organizationId, productId);
    return toView(await this.row(productId));
  }

  /** Saving what's already saved changes nothing, not even the product's "edited" time. */
  async save(
    user: AuthUser,
    productId: string,
    body: SaveSustainabilityBody,
  ): Promise<SustainabilityView> {
    await this.products.assertLive(user.organizationId, productId);
    const current = toView(await this.row(productId));
    if (sameFigures(current, body)) return current;

    const saved = await this.prisma.$transaction(async (tx) => {
      const row = toView(
        await tx.productSustainability.upsert({
          where: { productId },
          create: { productId, ...body },
          update: body,
          select: SUSTAINABILITY_FIELDS,
        }),
      );
      await productEdited(tx, user, productId, {
        action: 'SUSTAINABILITY_UPDATED',
        changes: figureChanges(current, row),
      });
      return row;
    });
    return saved;
  }

  private row(productId: string): Promise<SustainabilityRow | null> {
    return this.prisma.productSustainability.findUnique({
      where: { productId },
      select: SUSTAINABILITY_FIELDS,
    });
  }
}

function sameFigures(
  current: SustainabilityView,
  body: SaveSustainabilityBody,
): boolean {
  return (
    current.isRecyclable === body.isRecyclable &&
    FIGURES.every((field) => {
      const saved = current[field];
      const sent = body[field];
      if (saved === null || sent === null) return saved === sent;
      return Math.round(saved * 100) === Math.round(sent * 100);
    })
  );
}

function toView(row: SustainabilityRow | null): SustainabilityView {
  return {
    carbonFootprintKgCo2e: row?.carbonFootprintKgCo2e?.toNumber() ?? null,
    waterConsumptionLiters: row?.waterConsumptionLiters?.toNumber() ?? null,
    recycledContentPct: row?.recycledContentPct?.toNumber() ?? null,
    repairabilityScore: row?.repairabilityScore?.toNumber() ?? null,
    isRecyclable: row?.isRecyclable ?? null,
  };
}
