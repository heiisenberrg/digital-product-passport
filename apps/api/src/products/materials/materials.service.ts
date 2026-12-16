import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../auth/authenticated-user.js';
import { BusinessRuleError } from '../../common/errors/domain-errors.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  type MaterialLine,
  materialChanges,
} from '../../audit/audit-changes.js';
import { ProductsService, productEdited } from '../products.service.js';
import { overTotalError } from './material-rules.js';
import type {
  MaterialView,
  ReplaceMaterialsBody,
} from './materials.schemas.js';

const MATERIAL_FIELDS = {
  id: true,
  name: true,
  percentage: true,
  isRecyclable: true,
  originCountry: { select: { code: true, name: true } },
} as const satisfies Prisma.MaterialSelect;

type MaterialRow = Prisma.MaterialGetPayload<{
  select: typeof MATERIAL_FIELDS;
}>;

/** A material as it will be saved, at its position in the list. */
interface NextMaterial {
  name: string;
  percentage: number;
  originCountryCode: string | null;
  isRecyclable: boolean;
  sortOrder: number;
}

/**
 * A product's materials, read and saved as one ordered list: the editor sends
 * the whole list, and it replaces the saved one. A material left out is
 * deleted (published passports keep their own copy).
 */
@Injectable()
export class MaterialsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
  ) {}

  async list(
    organizationId: string,
    productId: string,
  ): Promise<MaterialView[]> {
    await this.products.assertLive(organizationId, productId);
    return (await this.rows(productId)).map(toView);
  }

  /** Sending the list that's saved changes nothing, not even the product's "edited" time. */
  async replace(
    user: AuthUser,
    productId: string,
    body: ReplaceMaterialsBody,
  ): Promise<MaterialView[]> {
    await this.products.assertLive(user.organizationId, productId);
    const next: NextMaterial[] = body.materials.map((material, sortOrder) => ({
      name: tidy(material.name),
      percentage: material.percentage,
      originCountryCode: material.originCountryCode,
      isRecyclable: material.isRecyclable,
      sortOrder,
    }));

    const error = overTotalError(next.map((m) => m.percentage));
    if (error) {
      throw new BusinessRuleError(error, [
        { path: 'materials', message: error },
      ]);
    }
    await this.assertCountriesKnown(next);

    const current = await this.rows(productId);
    if (sameList(current, next)) return current.map(toView);

    const saved = await this.prisma.$transaction(async (tx) => {
      await tx.material.deleteMany({ where: { productId } });
      await tx.material.createMany({
        data: next.map((material) => ({ ...material, productId })),
      });
      const rows = await tx.material.findMany({
        where: { productId },
        orderBy: { sortOrder: 'asc' },
        select: MATERIAL_FIELDS,
      });
      await productEdited(tx, user, productId, {
        action: 'MATERIALS_UPDATED',
        changes: materialChanges(current.map(toLine), rows.map(toLine)),
      });
      return rows;
    });
    return saved.map(toView);
  }

  private rows(productId: string): Promise<MaterialRow[]> {
    return this.prisma.material.findMany({
      where: { productId },
      orderBy: { sortOrder: 'asc' },
      select: MATERIAL_FIELDS,
    });
  }

  /** One message per row whose country isn't in the list, under that row's field. */
  private async assertCountriesKnown(next: NextMaterial[]): Promise<void> {
    const codes = [
      ...new Set(
        next.flatMap((m) => (m.originCountryCode ? [m.originCountryCode] : [])),
      ),
    ];
    if (codes.length === 0) return;
    const known = new Set(
      (
        await this.prisma.country.findMany({
          where: { code: { in: codes } },
          select: { code: true },
        })
      ).map((country) => country.code),
    );
    const message = 'Choose a country from the list.';
    const issues = next.flatMap((material, index) =>
      material.originCountryCode && !known.has(material.originCountryCode)
        ? [{ path: `materials.${index}.originCountryCode`, message }]
        : [],
    );
    if (issues.length > 0) throw new BusinessRuleError(message, issues);
  }
}

/** Same materials, same values, same order. */
function sameList(current: MaterialRow[], next: NextMaterial[]): boolean {
  return (
    current.length === next.length &&
    current.every((row, index) => {
      const material = next[index]!;
      return (
        row.name === material.name &&
        Math.round(row.percentage.toNumber() * 100) ===
          Math.round(material.percentage * 100) &&
        (row.originCountry?.code ?? null) === material.originCountryCode &&
        row.isRecyclable === material.isRecyclable
      );
    })
  );
}

/** "  Recycled   polyamide " → "Recycled polyamide". */
function tidy(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function toLine(row: MaterialRow): MaterialLine {
  return {
    name: row.name,
    percentage: row.percentage.toNumber(),
    country: row.originCountry?.name ?? null,
    isRecyclable: row.isRecyclable,
  };
}

function toView(row: MaterialRow): MaterialView {
  return {
    id: row.id,
    name: row.name,
    percentage: row.percentage.toNumber(),
    originCountry: row.originCountry,
    isRecyclable: row.isRecyclable,
  };
}
