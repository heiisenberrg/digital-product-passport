'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { categoriesKey } from '@/features/categories/api';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type ProductSummary = components['schemas']['ProductSummary'];
export type Product = components['schemas']['Product'];
export type ProductStatus = components['schemas']['ProductStatus'];
export type CreateProductRequest =
  components['schemas']['CreateProductRequest'];
export type UpdateProductRequest =
  components['schemas']['UpdateProductRequest'];
export type Material = components['schemas']['Material'];
export type MaterialInput = components['schemas']['MaterialInput'];
export type Sustainability = components['schemas']['Sustainability'];
export type SaveSustainabilityRequest =
  components['schemas']['SaveSustainabilityRequest'];

/** Every product query starts with this, so one invalidation reaches them all. */
const productsRoot = ['products'] as const;
export const productListKey = [...productsRoot, 'list'] as const;
export const productKey = (id: string) =>
  [...productsRoot, 'detail', id] as const;
// Under the product's key, so invalidating a product reaches its sections too.
const materialsKey = (id: string) => [...productKey(id), 'materials'] as const;
const sustainabilityKey = (id: string) =>
  [...productKey(id), 'sustainability'] as const;

/** The organization's products, most recently updated first. */
export function useProducts() {
  return useQuery({
    queryKey: productListKey,
    queryFn: async () => unwrap(await api.GET('/products')).data,
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: productKey(id),
    queryFn: async () =>
      unwrap(await api.GET('/products/{id}', { params: { path: { id } } })),
  });
}

/** Saves a new draft. The Categories page's counts change with it. */
export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateProductRequest) =>
      unwrap(await api.POST('/products', { body })),
    onSuccess: (product) => {
      queryClient.setQueryData(productKey(product.id), product);
      void queryClient.invalidateQueries({ queryKey: productListKey });
      void queryClient.invalidateQueries({ queryKey: categoriesKey });
    },
  });
}

/** Saves the General tab. The answer is the product as saved. */
export function useUpdateProduct(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: UpdateProductRequest) =>
      unwrap(
        await api.PATCH('/products/{id}', { params: { path: { id } }, body }),
      ),
    onSuccess: (product) => {
      queryClient.setQueryData(productKey(id), product);
      void queryClient.invalidateQueries({ queryKey: productListKey });
      void queryClient.invalidateQueries({ queryKey: categoriesKey });
    },
  });
}

/** Administrators only. Settles once the list has been fetched again. */
export function useDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(await api.DELETE('/products/{id}', { params: { path: { id } } }));
    },
    onSettled: (_data, _error, id) => {
      // Marked stale, not refetched: the editor being left would show "not found".
      void queryClient.invalidateQueries({
        queryKey: productKey(id),
        refetchType: 'none',
      });
      void queryClient.invalidateQueries({ queryKey: categoriesKey });
      return queryClient.invalidateQueries({ queryKey: productListKey });
    },
  });
}

export function useMaterials(id: string) {
  return useQuery({
    queryKey: materialsKey(id),
    queryFn: async () =>
      unwrap(
        await api.GET('/products/{id}/materials', {
          params: { path: { id } },
        }),
      ).data,
  });
}

/** Replaces the whole list. The product counts as edited, so the list and header refresh. */
export function useSaveMaterials(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (materials: MaterialInput[]) =>
      unwrap(
        await api.PUT('/products/{id}/materials', {
          params: { path: { id } },
          body: { materials },
        }),
      ).data,
    onSuccess: (materials) => {
      queryClient.setQueryData(materialsKey(id), materials);
      void queryClient.invalidateQueries({ queryKey: productListKey });
      void queryClient.invalidateQueries({
        queryKey: productKey(id),
        exact: true,
      });
    },
  });
}

export function useSustainability(id: string) {
  return useQuery({
    queryKey: sustainabilityKey(id),
    queryFn: async () =>
      unwrap(
        await api.GET('/products/{id}/sustainability', {
          params: { path: { id } },
        }),
      ),
  });
}

export function useSaveSustainability(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: SaveSustainabilityRequest) =>
      unwrap(
        await api.PUT('/products/{id}/sustainability', {
          params: { path: { id } },
          body,
        }),
      ),
    onSuccess: (figures) => {
      queryClient.setQueryData(sustainabilityKey(id), figures);
      void queryClient.invalidateQueries({ queryKey: productListKey });
      void queryClient.invalidateQueries({
        queryKey: productKey(id),
        exact: true,
      });
    },
  });
}
