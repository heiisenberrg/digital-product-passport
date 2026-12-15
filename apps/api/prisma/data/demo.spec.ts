import { DEMO_PRODUCTS, SCANS_PER_DAY } from './demo.js';
import { SEED_COMPOSITIONS, SEED_PRODUCTS } from './products.js';

const key = (product: { sku: string; serialNumber: string }) =>
  `${product.sku}/${product.serialNumber}`;

describe('the demo data', () => {
  const composed = new Set(SEED_COMPOSITIONS.map(key));
  const named = new Map(
    SEED_PRODUCTS.map((product) => [key(product), product]),
  );

  it('covers the twelve sample products, eight of them published', () => {
    expect(SEED_PRODUCTS).toHaveLength(12);
    expect(new Set(DEMO_PRODUCTS.map(key))).toEqual(new Set(named.keys()));
    const published = DEMO_PRODUCTS.filter(
      (product) => product.publishedDaysAgo.length > 0,
    );
    expect(published).toHaveLength(8);
    expect(
      DEMO_PRODUCTS.find((product) => product.sku === 'NVK-JKT-2041')
        ?.publishedDaysAgo,
    ).toHaveLength(3);
  });

  it('only publishes what publishing needs, before the scans start', () => {
    for (const product of DEMO_PRODUCTS) {
      const publishes = product.publishedDaysAgo;
      const items = [
        ...product.gallery,
        ...product.certifications,
        ...product.documents,
        ...(product.cover ? [product.cover] : []),
      ];
      if (publishes.length === 0) {
        expect(items).toEqual([]);
        continue;
      }
      // Complete: details, a cover and all five figures (and materials totalling 100%).
      const details = named.get(key(product));
      expect(details?.description && details.productionDate).toBeTruthy();
      expect(details?.originCountryCode).toBeTruthy();
      expect(product.cover?.stage).toBe(1);
      expect(composed.has(key(product))).toBe(true);
      // Oldest first, after it was created, and before the first scan.
      expect([...publishes].sort((a, b) => b - a)).toEqual(publishes);
      expect(publishes[0]).toBeLessThan(product.createdDaysAgo);
      expect(publishes[0]).toBeGreaterThanOrEqual(SCANS_PER_DAY.length);
      expect(items.every((item) => item.stage <= publishes.length)).toBe(true);
    }
  });

  it('leaves three drafts without sustainability figures', () => {
    const missing = DEMO_PRODUCTS.filter(
      (product) =>
        product.publishedDaysAgo.length === 0 && !composed.has(key(product)),
    ).map((product) => named.get(key(product))?.name);
    expect(missing).toEqual([
      'Lofoten Down Parka',
      'Ramsau Rain Pants',
      'Vidda Insulated Bottle 750 ml',
    ]);
  });
});
