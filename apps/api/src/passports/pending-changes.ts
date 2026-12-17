import { Prisma } from '../generated/prisma/client.js';
import { canonicalJson } from './content-hash.js';
import {
  buildProductContent,
  DRAFT_FIELDS,
  productContentOf,
  readSnapshot,
} from './passport-snapshot.js';

/**
 * Which of the organization's published products have saved edits their live
 * passport doesn't show yet: "Published · changes pending". With
 * `productIds`, only among those.
 *
 * Publishing sets the product's updatedAt to the version's publishedAt, and
 * every save moves updatedAt, so only products edited since their last
 * publish can differ, or those whose category was renamed since (the passport
 * shows the category's name; renaming moves the category's updatedAt). Those
 * few are then compared by content, so an edit that was undone, an archived
 * category, or a delete and restore, leaves nothing pending. The
 * organization's profile (name, logo, colour) isn't counted: it is the same
 * for all its products, and reaches each passport when that product is next
 * published.
 */
export async function productsWithPendingChanges(
  db: Prisma.TransactionClient,
  organizationId: string,
  productIds?: readonly string[],
): Promise<Set<string>> {
  if (productIds?.length === 0) return new Set();
  const among = productIds
    ? Prisma.sql`AND p.id = ANY(${[...productIds]}::uuid[])`
    : Prisma.empty;
  const edited = await db.$queryRaw<{ id: string }[]>`
    SELECT p.id FROM products p
    JOIN categories c ON c.id = p.category_id
    JOIN passports pp ON pp.product_id = p.id
    JOIN passport_versions v ON v.id = pp.current_version_id
    WHERE p.organization_id = ${organizationId}::uuid
      AND p.deleted_at IS NULL
      AND p.status = 'PUBLISHED'
      AND (p.updated_at > v.published_at OR c.updated_at > v.published_at)
      ${among}`;
  if (edited.length === 0) return new Set();

  const rows = await db.product.findMany({
    where: { id: { in: edited.map((row) => row.id) } },
    select: {
      id: true,
      ...DRAFT_FIELDS,
      passport: {
        select: { currentVersion: { select: { snapshot: true } } },
      },
    },
  });
  const pending = new Set<string>();
  for (const row of rows) {
    const live = row.passport?.currentVersion;
    if (!live) continue;
    const saved = canonicalJson(buildProductContent(row));
    const shown = canonicalJson(productContentOf(readSnapshot(live.snapshot)));
    if (saved !== shown) pending.add(row.id);
  }
  return pending;
}
