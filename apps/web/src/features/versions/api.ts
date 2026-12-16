'use client';

import { useQuery } from '@tanstack/react-query';
import { type Product, productKey } from '@/features/products/api';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type VersionHistory = components['schemas']['VersionHistory'];
export type PassportVersionSummary =
  components['schemas']['PassportVersionSummary'];
export type PassportVersion = components['schemas']['PassportVersion'];

/**
 * Under the product's key, with when it was last saved: a save, a publish and
 * an unpublish each move updatedAt, so the history is asked for again.
 */
const historyKey = (product: Pick<Product, 'id' | 'updatedAt'>) =>
  [...productKey(product.id), 'versions', product.updatedAt] as const;
/** A version's content never changes; whether it is live does, with the product. */
const versionKey = (
  product: Pick<Product, 'id' | 'updatedAt'>,
  version: number,
) =>
  [...productKey(product.id), 'version', version, product.updatedAt] as const;

/** Every published version, newest first, and the saved changes waiting. */
export function useVersionHistory(
  product: Pick<Product, 'id' | 'updatedAt'>,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const { id } = product;
  return useQuery({
    queryKey: historyKey(product),
    queryFn: async () =>
      unwrap(
        await api.GET('/products/{id}/versions', {
          params: { path: { id } },
        }),
      ),
    placeholderData: (previous) => previous,
    enabled,
  });
}

/**
 * One version as its passport page showed it. With `keepPrevious`, the last
 * one stays on screen while the next loads (a comparison after a publish).
 */
export function useVersion(
  product: Pick<Product, 'id' | 'updatedAt'>,
  version: number | null,
  { keepPrevious = false }: { keepPrevious?: boolean } = {},
) {
  const { id } = product;
  return useQuery({
    queryKey: versionKey(product, version ?? 0),
    queryFn: async () =>
      unwrap(
        await api.GET('/products/{id}/versions/{version}', {
          params: { path: { id, version: version ?? 0 } },
        }),
      ),
    enabled: version !== null,
    placeholderData: keepPrevious ? (previous) => previous : undefined,
  });
}

/** "3f9a2c1e": the start of a content hash, enough to tell versions apart. */
export function shortHash(contentHash: string): string {
  return contentHash.slice(0, 8);
}
