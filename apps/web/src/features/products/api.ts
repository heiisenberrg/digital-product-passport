'use client';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { categoriesKey } from '@/features/categories/api';
import { analyticsRoot } from '@/features/analytics/api';
import { dashboardRoot } from '@/features/dashboard/api';
import { passportsRoot } from '@/features/passports/api';
import type { Locale } from '@/i18n/locale';
import { messagesFor } from '@/i18n/messages';
import {
  api,
  type UploadProgress,
  unwrap,
  uploadOptions,
} from '@/lib/api/client';
import type { components, operations } from '@/lib/api/schema';

export type ProductSummary = components['schemas']['ProductSummary'];
export type ProductList = components['schemas']['ProductList'];
export type ProductListQuery = NonNullable<
  operations['Products_list']['parameters']['query']
>;
export type ProductSort = NonNullable<ProductListQuery['sort']>;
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
export type ProductImage = components['schemas']['ProductImage'];
export type ProductImages = components['schemas']['ProductImages'];
export type ImageKind = ProductImage['kind'];
export type Certification = components['schemas']['Certification'];
export type ProductDocument = components['schemas']['ProductDocument'];
export type DocumentKind = ProductDocument['kind'];
export type PassportBrief = components['schemas']['PassportBrief'];
export type PublishReadiness = components['schemas']['PublishReadiness'];
export type PublicPassport = components['schemas']['PublicPassport'];

/** Every product query starts with this, so one invalidation reaches them all. */
const productsRoot = ['products'] as const;
export const productListKey = [...productsRoot, 'list'] as const;
export const productKey = (id: string) =>
  [...productsRoot, 'detail', id] as const;
// Under the product's key, so invalidating a product reaches its sections too.
const materialsKey = (id: string) => [...productKey(id), 'materials'] as const;
const sustainabilityKey = (id: string) =>
  [...productKey(id), 'sustainability'] as const;
const imagesKey = (id: string) => [...productKey(id), 'images'] as const;
const certificationsKey = (id: string) =>
  [...productKey(id), 'certifications'] as const;
const documentsKey = (id: string) => [...productKey(id), 'documents'] as const;

/**
 * A file URL from the API (relative to the API) as the browser loads it:
 * through this app's /api, so the session cookie goes with it.
 */
export function fileSrc(url: string): string {
  return `/api${url}`;
}

/**
 * One page of the organization's products, searched, filtered and sorted, with
 * the catalogue's counts. A new search or page keeps the last one on screen
 * until it arrives.
 */
export function useProducts(
  query: ProductListQuery,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: [...productListKey, query],
    queryFn: async () =>
      unwrap(await api.GET('/products', { params: { query } })),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: productKey(id),
    queryFn: async () =>
      unwrap(await api.GET('/products/{id}', { params: { path: { id } } })),
  });
}

/**
 * Keyed by the product's last edit as well: every save moves it, so what
 * publishing needs, and how the passport looks, follow each save.
 */
const readinessRoot = (id: string) => [...productKey(id), 'readiness'] as const;
const readinessKey = (product: Product) =>
  [...readinessRoot(product.id), product.updatedAt] as const;
const previewKey = (product: Product) =>
  [...productKey(product.id), 'preview', product.updatedAt] as const;

/** What publishing still needs: the rail's checklist and the header's count. */
export function useReadiness(product: Product) {
  const { id } = product;
  return useQuery({
    queryKey: readinessKey(product),
    queryFn: async () =>
      unwrap(
        await api.GET('/products/{id}/readiness', {
          params: { path: { id } },
        }),
      ),
    // The last answer stays on screen while the next one loads.
    placeholderData: (previous) => previous,
  });
}

/** The saved draft as its passport page would show it. */
export function usePassportPreview(
  product: Product,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const { id } = product;
  return useQuery({
    queryKey: previewKey(product),
    queryFn: async () =>
      unwrap(
        await api.GET('/products/{id}/preview', { params: { path: { id } } }),
      ),
    placeholderData: (previous) => previous,
    enabled,
  });
}

/**
 * Publishes the saved data as the next version. Settles once the product
 * (status, version) has been fetched again, so the dialog's next step and the
 * header agree.
 */
export function usePublish(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      unwrap(
        await api.POST('/products/{id}/publish', { params: { path: { id } } }),
      ),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: productListKey });
      void queryClient.invalidateQueries({ queryKey: passportsRoot });
      void queryClient.invalidateQueries({ queryKey: dashboardRoot });
      // A refused publish changes no data, so its key stays: ask again.
      void queryClient.invalidateQueries({ queryKey: readinessRoot(id) });
      return queryClient.invalidateQueries({
        queryKey: productKey(id),
        exact: true,
      });
    },
  });
}

/**
 * Administrators only. Takes the passport offline (withdrawn as unpublished)
 * and makes the product a draft again. Settles once the product has been
 * fetched again, so the header shows the new state.
 */
export function useUnpublish(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      unwrap(
        await api.POST('/products/{id}/unpublish', {
          params: { path: { id } },
        }),
      ),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: productListKey });
      void queryClient.invalidateQueries({ queryKey: passportsRoot });
      void queryClient.invalidateQueries({ queryKey: dashboardRoot });
      return queryClient.invalidateQueries({
        queryKey: productKey(id),
        exact: true,
      });
    },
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
      void queryClient.invalidateQueries({ queryKey: dashboardRoot });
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
      // Its passport, if it had one, is now withdrawn; and it leaves the
      // most viewed products.
      void queryClient.invalidateQueries({ queryKey: passportsRoot });
      void queryClient.invalidateQueries({ queryKey: analyticsRoot });
      void queryClient.invalidateQueries({ queryKey: dashboardRoot });
      return queryClient.invalidateQueries({ queryKey: productListKey });
    },
  });
}

/**
 * Administrators only. Brings a deleted product back; a passport its delete
 * withdrew is active again. Settles once the lists have been fetched again.
 */
export function useRestoreProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(
        await api.POST('/products/{id}/restore', { params: { path: { id } } }),
      ),
    onSuccess: (product) =>
      queryClient.setQueryData(productKey(product.id), product),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: categoriesKey });
      void queryClient.invalidateQueries({ queryKey: passportsRoot });
      void queryClient.invalidateQueries({ queryKey: analyticsRoot });
      void queryClient.invalidateQueries({ queryKey: dashboardRoot });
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

export function useImages(id: string) {
  return useQuery({
    queryKey: imagesKey(id),
    queryFn: async () =>
      unwrap(
        await api.GET('/products/{id}/images', { params: { path: { id } } }),
      ),
  });
}

/**
 * Applies an image change to the cached cover and gallery, and refreshes
 * what shows the cover or the "edited" time: the product and the list.
 */
function useImagesChanged(id: string) {
  const queryClient = useQueryClient();
  return (change: (images: ProductImages) => ProductImages) => {
    queryClient.setQueryData<ProductImages>(
      imagesKey(id),
      (images) => images && change(images),
    );
    void queryClient.invalidateQueries({ queryKey: productListKey });
    void queryClient.invalidateQueries({
      queryKey: productKey(id),
      exact: true,
    });
  };
}

/** Uploads one image. A new cover replaces the current one. */
export function useUploadImage(id: string) {
  const changed = useImagesChanged(id);
  return useMutation({
    mutationFn: async ({
      file,
      kind,
      progress,
    }: {
      file: File;
      kind: ImageKind;
      progress?: UploadProgress;
    }) => {
      const form = new FormData();
      form.append('kind', kind);
      form.append('file', file);
      return unwrap(
        await api.POST('/products/{id}/images', {
          params: { path: { id } },
          // The schema types the multipart fields; they travel as FormData.
          body: form as unknown as { file: string; kind: ImageKind },
          bodySerializer: (body) => body as unknown as FormData,
          ...uploadOptions(progress),
        }),
      );
    },
    onSuccess: (image) =>
      changed((images) =>
        image.kind === 'cover'
          ? { ...images, cover: image }
          : { ...images, gallery: [...images.gallery, image] },
      ),
  });
}

/** Removes the cover or a gallery image at once. */
export function useRemoveImage(id: string) {
  const changed = useImagesChanged(id);
  return useMutation({
    mutationFn: async (imageId: string) => {
      unwrap(
        await api.DELETE('/products/{id}/images/{imageId}', {
          params: { path: { id, imageId } },
        }),
      );
      return imageId;
    },
    onSuccess: (imageId) =>
      changed((images) => ({
        cover: images.cover?.id === imageId ? null : images.cover,
        gallery: images.gallery.filter((image) => image.id !== imageId),
      })),
  });
}

export interface ImageEdits {
  altTexts: { imageId: string; altText: string | null }[];
  /** The whole gallery in its new order, or null when it didn't move. */
  order: string[] | null;
}

/** Saves edited alt texts, then the gallery order, and reads back the result. */
export function useSaveImageEdits(id: string) {
  const queryClient = useQueryClient();
  const changed = useImagesChanged(id);
  return useMutation({
    mutationFn: async ({ altTexts, order }: ImageEdits) => {
      for (const { imageId, altText } of altTexts) {
        unwrap(
          await api.PATCH('/products/{id}/images/{imageId}', {
            params: { path: { id, imageId } },
            body: { altText },
          }),
        );
      }
      if (order) {
        return unwrap(
          await api.PATCH('/products/{id}/images/order', {
            params: { path: { id } },
            body: { imageIds: order },
          }),
        );
      }
      return unwrap(
        await api.GET('/products/{id}/images', { params: { path: { id } } }),
      );
    },
    onSuccess: (images) => changed(() => images),
    // Some edits may have been saved before the failure: show what's saved.
    onError: () =>
      void queryClient.invalidateQueries({ queryKey: imagesKey(id) }),
  });
}

export function useCertifications(id: string) {
  return useQuery({
    queryKey: certificationsKey(id),
    queryFn: async () =>
      unwrap(
        await api.GET('/products/{id}/certifications', {
          params: { path: { id } },
        }),
      ).data,
  });
}

/** As `useImagesChanged`, for the certifications. */
function useCertificationsChanged(id: string) {
  const queryClient = useQueryClient();
  return (change: (list: Certification[]) => Certification[]) => {
    queryClient.setQueryData<Certification[]>(
      certificationsKey(id),
      (list) => list && change(list),
    );
    void queryClient.invalidateQueries({ queryKey: productListKey });
    void queryClient.invalidateQueries({
      queryKey: productKey(id),
      exact: true,
    });
  };
}

/** What the certification dialog sends. Blank expiry: it doesn't expire. */
export interface CertificationInput {
  name: string;
  issuingAuthority: string;
  issueDate: string;
  expiryDate: string;
  /** Required to add one; when editing, only to replace the PDF. */
  file: File | null;
}

/** Adds a certification, or edits one when `certificationId` is given. */
export function useSaveCertification(id: string) {
  const changed = useCertificationsChanged(id);
  return useMutation({
    mutationFn: async ({
      certificationId,
      input,
      progress,
    }: {
      certificationId?: string;
      input: CertificationInput;
      progress?: UploadProgress;
    }) => {
      const form = new FormData();
      form.append('name', input.name);
      form.append('issuingAuthority', input.issuingAuthority);
      form.append('issueDate', input.issueDate);
      form.append('expiryDate', input.expiryDate);
      if (input.file) form.append('file', input.file);
      // The schema types the multipart fields; they travel as FormData.
      const body = form as unknown as {
        file: string;
        name: string;
        issuingAuthority: string;
        issueDate: string;
      };
      const bodySerializer = (value: unknown) => value as FormData;
      const options = uploadOptions(progress);
      return unwrap(
        certificationId
          ? await api.PATCH('/products/{id}/certifications/{certificationId}', {
              params: { path: { id, certificationId } },
              body,
              bodySerializer,
              ...options,
            })
          : await api.POST('/products/{id}/certifications', {
              params: { path: { id } },
              body,
              bodySerializer,
              ...options,
            }),
      );
    },
    onSuccess: (saved) =>
      changed((list) =>
        list.some((item) => item.id === saved.id)
          ? list.map((item) => (item.id === saved.id ? saved : item))
          : [...list, saved],
      ),
  });
}

export function useRemoveCertification(id: string) {
  const changed = useCertificationsChanged(id);
  return useMutation({
    mutationFn: async (certificationId: string) => {
      unwrap(
        await api.DELETE('/products/{id}/certifications/{certificationId}', {
          params: { path: { id, certificationId } },
        }),
      );
      return certificationId;
    },
    onSuccess: (certificationId) =>
      changed((list) => list.filter((item) => item.id !== certificationId)),
  });
}

/** The passport's download slots, in the order it shows them. */
export const DOCUMENT_KINDS: readonly DocumentKind[] = [
  'user_manual',
  'warranty',
  'technical_datasheet',
];

/** Each slot's name in English, as the editor and the version comparison show it. */
export const DOCUMENT_NAMES: Record<DocumentKind, string> = {
  user_manual: 'User manual',
  warranty: 'Warranty',
  technical_datasheet: 'Technical datasheet',
};

/** A slot's name in either language: "User manual" · "Manuale d’uso". */
export function documentName(
  kind: DocumentKind,
  locale: Locale = 'en',
): string {
  return messagesFor(locale).catalogue.documentNames[kind];
}

export function useDocuments(id: string) {
  return useQuery({
    queryKey: documentsKey(id),
    queryFn: async () =>
      unwrap(
        await api.GET('/products/{id}/documents', {
          params: { path: { id } },
        }),
      ).data,
  });
}

/** As `useImagesChanged`, for the documents. */
function useDocumentsChanged(id: string) {
  const queryClient = useQueryClient();
  return (change: (list: ProductDocument[]) => ProductDocument[]) => {
    queryClient.setQueryData<ProductDocument[]>(
      documentsKey(id),
      (list) => list && change(list),
    );
    void queryClient.invalidateQueries({ queryKey: productListKey });
    void queryClient.invalidateQueries({
      queryKey: productKey(id),
      exact: true,
    });
  };
}

/** Fills a slot, or replaces its PDF (the title stays). */
export function useUploadDocument(id: string) {
  const changed = useDocumentsChanged(id);
  return useMutation({
    mutationFn: async ({
      kind,
      file,
      progress,
    }: {
      kind: DocumentKind;
      file: File;
      progress?: UploadProgress;
    }) => {
      const form = new FormData();
      form.append('kind', kind);
      form.append('file', file);
      return unwrap(
        await api.POST('/products/{id}/documents', {
          params: { path: { id } },
          // The schema types the multipart fields; they travel as FormData.
          body: form as unknown as { file: string; kind: DocumentKind },
          bodySerializer: (body) => body as unknown as FormData,
          ...uploadOptions(progress),
        }),
      );
    },
    onSuccess: (saved) =>
      changed((list) =>
        [...list.filter((item) => item.kind !== saved.kind), saved].sort(
          (a, b) =>
            DOCUMENT_KINDS.indexOf(a.kind) - DOCUMENT_KINDS.indexOf(b.kind),
        ),
      ),
  });
}

export function useRemoveDocument(id: string) {
  const changed = useDocumentsChanged(id);
  return useMutation({
    mutationFn: async (documentId: string) => {
      unwrap(
        await api.DELETE('/products/{id}/documents/{documentId}', {
          params: { path: { id, documentId } },
        }),
      );
      return documentId;
    },
    onSuccess: (documentId) =>
      changed((list) => list.filter((item) => item.id !== documentId)),
  });
}

/** Saves edited titles one by one, then shows the documents as saved. */
export function useSaveDocumentTitles(id: string) {
  const queryClient = useQueryClient();
  const changed = useDocumentsChanged(id);
  return useMutation({
    mutationFn: async (titles: { documentId: string; title: string }[]) => {
      for (const { documentId, title } of titles) {
        unwrap(
          await api.PATCH('/products/{id}/documents/{documentId}', {
            params: { path: { id, documentId } },
            body: { title },
          }),
        );
      }
      return unwrap(
        await api.GET('/products/{id}/documents', {
          params: { path: { id } },
        }),
      ).data;
    },
    onSuccess: (list) => changed(() => list),
    // Some titles may have been saved before the failure: show what's saved.
    onError: () =>
      void queryClient.invalidateQueries({ queryKey: documentsKey(id) }),
  });
}
