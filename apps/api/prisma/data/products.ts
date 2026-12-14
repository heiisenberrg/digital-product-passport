/** A sample product the seed creates as a draft, in a category named here. */
export interface SeedProduct {
  name: string;
  sku: string;
  serialNumber: string;
  /** One of DEFAULT_CATEGORIES. */
  category: string;
  description: string | null;
  /** YYYY-MM-DD. */
  productionDate: string | null;
  originCountryCode: string | null;
}

/**
 * The products of the design, so a fresh installation has something to show.
 * Fictional, like the organization. Two are left incomplete on purpose: they
 * show what "Needed to publish" means.
 */
export const SEED_PRODUCTS: readonly SeedProduct[] = [
  {
    name: 'Arctic Trail Shell Jacket',
    sku: 'NVK-JKT-2041',
    serialNumber: 'NV2041-00087',
    category: 'Apparel',
    description:
      'A 3-layer waterproof, breathable shell built for multi-day treks in changeable ' +
      'mountain weather. Recycled face fabric, a PFC-free water-repellent finish and ' +
      'fully taped seams. Designed to be repaired: every zip, cuff and panel can be ' +
      'replaced at a Nordvik repair partner.',
    productionDate: '2026-09-14',
    originCountryCode: 'PT',
  },
  {
    name: 'Fjell 40L Hiking Backpack',
    sku: 'NVK-BPK-0408',
    serialNumber: 'NV0408-00213',
    category: 'Backpacks & Bags',
    description:
      'A 40-litre pack for long day hikes and hut-to-hut trips, with an adjustable ' +
      'back system, a recycled nylon body and a removable rain cover.',
    productionDate: '2026-08-02',
    originCountryCode: 'VN',
  },
  {
    name: 'Kjerag Climbing Harness',
    sku: 'NVK-HRN-0220',
    serialNumber: 'NV0220-00041',
    category: 'Accessories',
    description:
      'A light, adjustable sport-climbing harness with four gear loops and a ' +
      'reinforced belay loop. Inspect before every use; retire after a hard fall.',
    productionDate: '2026-06-30',
    originCountryCode: 'VN',
  },
  {
    name: 'Lofoten Down Parka',
    sku: 'NVK-PRK-3300',
    serialNumber: 'NV3300-00012',
    category: 'Apparel',
    description:
      'A long parka filled with responsibly sourced down, for cold, dry winter days.',
    productionDate: null,
    originCountryCode: 'PT',
  },
  {
    name: 'Ramsau Rain Pants',
    sku: 'NVK-PNT-1505',
    serialNumber: 'NV1505-00031',
    category: 'Apparel',
    description: null,
    productionDate: null,
    originCountryCode: null,
  },
  {
    name: 'Sarek Trekking Boot',
    sku: 'NVK-BOT-0912',
    serialNumber: 'NV0912-00104',
    category: 'Footwear',
    description:
      'A full-grain leather trekking boot with a resoleable Vibram outsole and a ' +
      'waterproof membrane. Made to be resoled rather than replaced.',
    productionDate: '2026-07-21',
    originCountryCode: 'IT',
  },
  {
    name: 'Tind Merino Base Layer',
    sku: 'NVK-BSL-1120',
    serialNumber: 'NV1120-00064',
    category: 'Apparel',
    description:
      'A long-sleeved base layer in 200 g/m² merino wool: warm when damp, and fresh ' +
      'for days. Wash cool and dry flat.',
    productionDate: '2026-10-05',
    originCountryCode: 'IT',
  },
  {
    name: 'Vidda Insulated Bottle 750 ml',
    sku: 'NVK-BTL-0750',
    serialNumber: 'NV0750-00019',
    category: 'Camp Kitchen',
    description:
      'A double-walled stainless steel bottle that keeps drinks hot for 12 hours ' +
      'and cold for 24.',
    productionDate: '2026-05-18',
    originCountryCode: 'CN',
  },
];

/** A sample product's materials and sustainability figures, found by SKU and serial number. */
export interface SeedComposition {
  sku: string;
  serialNumber: string;
  materials: {
    name: string;
    percentage: number;
    originCountryCode: string | null;
    isRecyclable: boolean;
  }[];
  sustainability: {
    carbonFootprintKgCo2e: number;
    waterConsumptionLiters: number;
    recycledContentPct: number;
    repairabilityScore: number;
    isRecyclable: boolean;
  };
}

/** The design's figures for the Arctic Trail Shell Jacket: complete, totalling 100%. */
export const SEED_COMPOSITIONS: readonly SeedComposition[] = [
  {
    sku: 'NVK-JKT-2041',
    serialNumber: 'NV2041-00087',
    materials: [
      {
        name: 'Recycled polyamide (face fabric)',
        percentage: 62,
        originCountryCode: 'TW',
        isRecyclable: true,
      },
      {
        name: 'ePTFE membrane',
        percentage: 18,
        originCountryCode: 'JP',
        isRecyclable: false,
      },
      {
        name: 'Recycled polyester (lining)',
        percentage: 14,
        originCountryCode: 'PT',
        isRecyclable: true,
      },
      {
        name: 'Zips & trims (metal, POM)',
        percentage: 4,
        originCountryCode: 'JP',
        isRecyclable: false,
      },
      {
        name: 'Elastane (cuffs)',
        percentage: 2,
        originCountryCode: 'IT',
        isRecyclable: false,
      },
    ],
    sustainability: {
      carbonFootprintKgCo2e: 14.2,
      waterConsumptionLiters: 86,
      recycledContentPct: 76,
      repairabilityScore: 8.4,
      isRecyclable: true,
    },
  },
];
