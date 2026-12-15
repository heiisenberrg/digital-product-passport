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
 * show what "Needed to publish" means. The demo (data/demo.ts) publishes
 * eight of them.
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
  {
    name: 'Hardanger Wool Beanie',
    sku: 'NVK-BNE-0115',
    serialNumber: 'NV0115-00208',
    category: 'Accessories',
    description:
      'A rib-knit beanie in undyed Norwegian wool, lined at the ears with merino. ' +
      'Warm, breathable and naturally odour-resistant.',
    productionDate: '2026-09-02',
    originCountryCode: 'NO',
  },
  {
    name: 'Jotun 2-Person Tent',
    sku: 'NVK-TNT-0202',
    serialNumber: 'NV0202-00027',
    category: 'Tents & Shelters',
    description:
      'A freestanding three-season tent for two, with two doors, two porches and ' +
      'aluminium poles. Every pole section and panel can be replaced.',
    productionDate: '2026-04-27',
    originCountryCode: 'VN',
  },
  {
    name: 'Senja Trail Running Shoe',
    sku: 'NVK-TRS-0611',
    serialNumber: 'NV0611-00152',
    category: 'Footwear',
    description:
      'A light trail shoe with a recycled mesh upper, a rock plate and a grippy ' +
      'outsole for wet, rocky paths.',
    productionDate: '2026-08-19',
    originCountryCode: 'PT',
  },
  {
    name: 'Rondane Carbon Trekking Poles',
    sku: 'NVK-PLS-0930',
    serialNumber: 'NV0930-00076',
    category: 'Accessories',
    description:
      'A pair of three-section carbon poles with cork grips and replaceable ' +
      'tungsten tips. Fold to 38 cm.',
    productionDate: '2026-10-28',
    originCountryCode: 'IT',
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

/**
 * The sample products' materials (each list totalling 100%) and figures: the
 * design's for the Arctic Trail Shell Jacket, and complete ones for the
 * products the demo publishes and for the trekking poles, which only lack a
 * cover image. The parka, rain pants and bottle have none, on purpose.
 */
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
  {
    sku: 'NVK-BPK-0408',
    serialNumber: 'NV0408-00213',
    materials: [
      {
        name: 'Recycled nylon 210D (body)',
        percentage: 68,
        originCountryCode: 'TW',
        isRecyclable: true,
      },
      {
        name: 'Polyurethane coating',
        percentage: 9,
        originCountryCode: 'VN',
        isRecyclable: false,
      },
      {
        name: 'Aluminium frame stay',
        percentage: 11,
        originCountryCode: 'VN',
        isRecyclable: true,
      },
      {
        name: 'EVA foam (back panel)',
        percentage: 8,
        originCountryCode: 'CN',
        isRecyclable: false,
      },
      {
        name: 'Buckles & zips (POM, metal)',
        percentage: 4,
        originCountryCode: 'JP',
        isRecyclable: false,
      },
    ],
    sustainability: {
      carbonFootprintKgCo2e: 9.8,
      waterConsumptionLiters: 41,
      recycledContentPct: 68,
      repairabilityScore: 8.9,
      isRecyclable: true,
    },
  },
  {
    sku: 'NVK-HRN-0220',
    serialNumber: 'NV0220-00041',
    materials: [
      {
        name: 'Polyamide webbing',
        percentage: 58,
        originCountryCode: 'VN',
        isRecyclable: true,
      },
      {
        name: 'Polyester padding',
        percentage: 22,
        originCountryCode: 'VN',
        isRecyclable: true,
      },
      {
        name: 'Aluminium buckles',
        percentage: 15,
        originCountryCode: 'IT',
        isRecyclable: true,
      },
      {
        name: 'Dyneema belay loop',
        percentage: 5,
        originCountryCode: 'NL',
        isRecyclable: false,
      },
    ],
    sustainability: {
      carbonFootprintKgCo2e: 3.1,
      waterConsumptionLiters: 12,
      recycledContentPct: 18,
      repairabilityScore: 3.5,
      isRecyclable: false,
    },
  },
  {
    sku: 'NVK-BOT-0912',
    serialNumber: 'NV0912-00104',
    materials: [
      {
        name: 'Full-grain leather (upper)',
        percentage: 46,
        originCountryCode: 'IT',
        isRecyclable: false,
      },
      {
        name: 'Vibram rubber outsole',
        percentage: 27,
        originCountryCode: 'IT',
        isRecyclable: true,
      },
      {
        name: 'Waterproof membrane',
        percentage: 8,
        originCountryCode: 'DE',
        isRecyclable: false,
      },
      {
        name: 'Recycled polyester lining',
        percentage: 11,
        originCountryCode: 'IT',
        isRecyclable: true,
      },
      {
        name: 'Nylon shank & laces',
        percentage: 8,
        originCountryCode: 'IT',
        isRecyclable: true,
      },
    ],
    sustainability: {
      carbonFootprintKgCo2e: 17.6,
      waterConsumptionLiters: 142,
      recycledContentPct: 22,
      repairabilityScore: 9.1,
      isRecyclable: false,
    },
  },
  {
    sku: 'NVK-BSL-1120',
    serialNumber: 'NV1120-00064',
    materials: [
      {
        name: 'Merino wool',
        percentage: 96,
        originCountryCode: 'NZ',
        isRecyclable: true,
      },
      {
        name: 'Elastane',
        percentage: 4,
        originCountryCode: 'IT',
        isRecyclable: false,
      },
    ],
    sustainability: {
      carbonFootprintKgCo2e: 6.4,
      waterConsumptionLiters: 118,
      recycledContentPct: 0,
      repairabilityScore: 6.2,
      isRecyclable: true,
    },
  },
  {
    sku: 'NVK-BNE-0115',
    serialNumber: 'NV0115-00208',
    materials: [
      {
        name: 'Norwegian wool',
        percentage: 82,
        originCountryCode: 'NO',
        isRecyclable: true,
      },
      {
        name: 'Merino wool (lining)',
        percentage: 18,
        originCountryCode: 'NZ',
        isRecyclable: true,
      },
    ],
    sustainability: {
      carbonFootprintKgCo2e: 1.9,
      waterConsumptionLiters: 34,
      recycledContentPct: 0,
      repairabilityScore: 7,
      isRecyclable: true,
    },
  },
  {
    sku: 'NVK-TNT-0202',
    serialNumber: 'NV0202-00027',
    materials: [
      {
        name: 'Recycled nylon ripstop (fly)',
        percentage: 44,
        originCountryCode: 'TW',
        isRecyclable: true,
      },
      {
        name: 'Aluminium poles',
        percentage: 27,
        originCountryCode: 'KR',
        isRecyclable: true,
      },
      {
        name: 'Polyester mesh (inner)',
        percentage: 17,
        originCountryCode: 'VN',
        isRecyclable: true,
      },
      {
        name: 'Polyurethane floor coating',
        percentage: 8,
        originCountryCode: 'VN',
        isRecyclable: false,
      },
      {
        name: 'Stakes & guylines',
        percentage: 4,
        originCountryCode: 'VN',
        isRecyclable: true,
      },
    ],
    sustainability: {
      carbonFootprintKgCo2e: 21.3,
      waterConsumptionLiters: 96,
      recycledContentPct: 44,
      repairabilityScore: 8.7,
      isRecyclable: true,
    },
  },
  {
    sku: 'NVK-TRS-0611',
    serialNumber: 'NV0611-00152',
    materials: [
      {
        name: 'Recycled polyester mesh (upper)',
        percentage: 38,
        originCountryCode: 'PT',
        isRecyclable: true,
      },
      {
        name: 'Rubber outsole',
        percentage: 31,
        originCountryCode: 'PT',
        isRecyclable: false,
      },
      {
        name: 'EVA midsole',
        percentage: 24,
        originCountryCode: 'PT',
        isRecyclable: false,
      },
      {
        name: 'TPU rock plate',
        percentage: 7,
        originCountryCode: 'PT',
        isRecyclable: false,
      },
    ],
    sustainability: {
      carbonFootprintKgCo2e: 11.2,
      waterConsumptionLiters: 64,
      recycledContentPct: 38,
      repairabilityScore: 4.1,
      isRecyclable: false,
    },
  },
  {
    sku: 'NVK-PLS-0930',
    serialNumber: 'NV0930-00076',
    materials: [
      {
        name: 'Carbon fibre shafts',
        percentage: 71,
        originCountryCode: 'IT',
        isRecyclable: false,
      },
      {
        name: 'Cork grips',
        percentage: 16,
        originCountryCode: 'PT',
        isRecyclable: true,
      },
      {
        name: 'Aluminium locks',
        percentage: 10,
        originCountryCode: 'IT',
        isRecyclable: true,
      },
      {
        name: 'Tungsten carbide tips',
        percentage: 3,
        originCountryCode: 'AT',
        isRecyclable: true,
      },
    ],
    sustainability: {
      carbonFootprintKgCo2e: 4.6,
      waterConsumptionLiters: 22,
      recycledContentPct: 12,
      repairabilityScore: 7.8,
      isRecyclable: false,
    },
  },
];
