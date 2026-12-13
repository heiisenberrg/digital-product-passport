import type { Prisma } from '../../src/generated/prisma/client.js';

/**
 * The one company this installation serves (the brief: one company, no sign-up).
 * Fictional. `.example` is a domain reserved for documentation, so the link goes nowhere real.
 */
export const ORGANIZATION = {
  name: 'Acme Outdoor Co.',
  slug: 'acme-outdoor',
  website: 'https://acme-outdoor.example',
  brandColor: '#2E7D32',
  timezone: 'Europe/Rome',
} satisfies Prisma.OrganizationCreateInput;

/** The categories the organization starts with. Admins can add, rename and archive them. */
export const DEFAULT_CATEGORIES: readonly string[] = [
  'Apparel',
  'Footwear',
  'Backpacks & Bags',
  'Tents & Shelters',
  'Sleeping Gear',
  'Camp Kitchen',
  'Lighting & Electronics',
  'Accessories',
];
