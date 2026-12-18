/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PASSPORT } from '@/test/fixtures';
import { jsonResponse, renderWithProviders } from '@/test/render';
import type { Product } from '../api';
import { PreviewSection } from './PreviewSection';

const PRODUCT: Product = {
  id: 'p1',
  name: 'Test Shell Jacket',
  sku: 'TST-JKT-0001',
  serialNumber: 'TS0001-00001',
  status: 'PUBLISHED',
  category: { id: 'c1', name: 'Apparel', archived: false },
  originCountry: null,
  coverImage: null,
  passport: {
    publicId: PASSPORT.passport!.publicId,
    url: PASSPORT.passport!.url,
    status: 'ACTIVE',
    version: 1,
    firstPublishedAt: '2026-12-09T12:00:00.000Z',
    publishedAt: '2026-12-09T12:00:00.000Z',
    withdrawnAt: null,
  },
  views: 0,
  changesPending: true,
  updatedAt: '2026-12-14T09:00:00.000Z',
  deletedAt: null,
  description: null,
  productionDate: null,
  createdAt: '2026-10-01T08:00:00.000Z',
};

beforeEach(() => {
  // The preview, for every call: the frame's address needs nothing else.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => jsonResponse(200, { ...PASSPORT, preview: true })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PreviewSection', () => {
  it('shows the passport still: the editor looks at it again and again', async () => {
    const { container } = renderWithProviders(
      <PreviewSection product={PRODUCT} />,
    );

    expect(
      await screen.findByRole('heading', { name: 'Test Shell Jacket' }),
    ).toBeInTheDocument();
    expect(container.querySelector('[data-reveal]')).toBeNull();
    expect(container.querySelector('[data-count]')).toBeNull();
  });
});
