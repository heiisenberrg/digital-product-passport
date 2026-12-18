'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { productKey, type Product } from '@/features/products/api';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type AuditLog = components['schemas']['AuditLog'];
export type AuditLogEntry = components['schemas']['AuditLogEntry'];
export type AuditAction = components['schemas']['AuditAction'];
export type AuditChange = components['schemas']['AuditChange'];
export type ProductHistory = components['schemas']['ProductHistory'];
export type ProductHistoryEntry = components['schemas']['ProductHistoryEntry'];

/**
 * The audit log's "Action type" filter (the API's AuditLogQuery.type). The
 * view names each with the glossary's word: "Products" · "Prodotti".
 */
export const ACTION_TYPES = [
  'products',
  'passports',
  'users',
  'signIns',
  'categories',
  'organization',
] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

export interface AuditLogFilters {
  userId?: string;
  type?: ActionType;
  /** "true": changes only, without sign-ins (the dashboard's Recent activity). */
  changesOnly?: 'true';
  /** "2026-12-01", a day in the organization's time zone. */
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export const auditLogKey = ['audit-log'] as const;

/**
 * One page of the organization's audit log (administrators only). While the
 * next page or filter loads, the last one stays on screen. Always read fresh
 * when opened: any change anywhere adds to it.
 */
export function useAuditLog(
  filters: AuditLogFilters,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: [...auditLogKey, filters],
    queryFn: async () =>
      unwrap(await api.GET('/audit-logs', { params: { query: filters } })),
    placeholderData: keepPreviousData,
    staleTime: 0,
    enabled,
  });
}

/**
 * A product's latest changes, newest first. Keyed by the product's
 * updatedAt: every change it records moves that too, so a save refetches it.
 */
export function useProductHistory(
  product: Pick<Product, 'id' | 'updatedAt'>,
  {
    pageSize = 100,
    enabled = true,
  }: { pageSize?: number; enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: [
      ...productKey(product.id),
      'history',
      product.updatedAt,
      pageSize,
    ],
    queryFn: async () =>
      unwrap(
        await api.GET('/products/{id}/history', {
          params: { path: { id: product.id }, query: { pageSize } },
        }),
      ),
    enabled,
  });
}
