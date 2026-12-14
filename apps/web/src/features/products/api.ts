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

/** Every product query starts with this, so one invalidation reaches them all. */
const productsRoot = ['products'] as const;
export const productListKey = [...productsRoot, 'list'] as const;
export const productKey = (id: string) =>
  [...productsRoot, 'detail', id] as const;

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
