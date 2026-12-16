'use client';

import SearchOffOutlined from '@mui/icons-material/SearchOffOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import NextLink from 'next/link';
import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AuditTrailCard } from '@/features/audit/components/AuditTrailCard';
import { useMessages } from '@/i18n/I18nProvider';
import { ApiError } from '@/lib/api/client';
import { type Product, useProduct, useReadiness } from '../api';
import { type EditorSection, ProductEditorHeader } from './ProductEditorHeader';
import { PassportStatusCard } from './PassportStatusCard';
import { PreviewSection } from './PreviewSection';
import { ProductGeneralForm } from './ProductGeneralForm';
import { ReadyToPublishCard } from './ReadyToPublishCard';
import { CertificationsSection } from './CertificationsForm';
import { DocumentsSection } from './DocumentsForm';
import { ImagesSection } from './ImagesForm';
import { MaterialsSection } from './MaterialsForm';
import { SustainabilitySection } from './SustainabilityForm';

/** /products/new: the General information form, empty. */
export function NewProductView() {
  return (
    <Stack sx={{ gap: 6 }}>
      <ProductEditorHeader mode="new" />
      <EditorColumns rail={<PassportStatusCard />}>
        <ProductGeneralForm />
      </EditorColumns>
    </Stack>
  );
}

/** /products/{id}/edit, /materials, … /preview: one tab of a product. */
export function EditProductView({ section }: { section: EditorSection }) {
  const { id } = useParams<{ id: string }>();
  const product = useProduct(id);

  if (product.isPending) return <EditorSkeleton />;
  if (product.isError) {
    const missing =
      product.error instanceof ApiError &&
      // A malformed id is answered 400; to the person it is the same dead link.
      (product.error.status === 404 || product.error.status === 400);
    return missing ? (
      <ProductNotFound />
    ) : (
      <LoadError onRetry={product.refetch} />
    );
  }
  return <Editor product={product.data} section={section} />;
}

function Editor({
  product,
  section,
}: {
  product: Product;
  section: EditorSection;
}) {
  const readiness = useReadiness(product);
  return (
    <Stack sx={{ gap: 6 }}>
      <ProductEditorHeader
        mode="edit"
        product={product}
        section={section}
        readiness={readiness.data}
      />
      <EditorColumns
        rail={
          <>
            <PassportStatusCard product={product} />
            <ReadyToPublishCard
              productId={product.id}
              readiness={readiness.data}
            />
            <AuditTrailCard product={product} />
          </>
        }
      >
        {/* Keyed by product: opening another product starts from its saved values. */}
        {section === 'general' && (
          <ProductGeneralForm key={product.id} product={product} />
        )}
        {section === 'materials' && (
          <MaterialsSection key={product.id} product={product} />
        )}
        {section === 'sustainability' && (
          <SustainabilitySection key={product.id} product={product} />
        )}
        {section === 'certifications' && (
          <CertificationsSection key={product.id} product={product} />
        )}
        {section === 'documents' && (
          <DocumentsSection key={product.id} product={product} />
        )}
        {section === 'images' && (
          <ImagesSection key={product.id} product={product} />
        )}
        {section === 'preview' && <PreviewSection product={product} />}
      </EditorColumns>
    </Stack>
  );
}

/** The form beside the passport rail; the rail drops below it on narrow screens. */
function EditorColumns({
  rail,
  children,
}: {
  rail: ReactNode;
  children: ReactNode;
}) {
  const t = useMessages();
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 6,
        alignItems: 'flex-start',
      }}
    >
      <Box sx={{ flex: '999 1 520px', minWidth: 0 }}>{children}</Box>
      <Box
        component="aside"
        aria-label={t.editor.page.passportStatus}
        sx={{
          flex: '1 1 300px',
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
        }}
      >
        {rail}
      </Box>
    </Box>
  );
}

export function ProductNotFound() {
  const t = useMessages();
  return (
    <Box sx={{ mt: 12 }}>
      <EmptyState
        icon={SearchOffOutlined}
        headingLevel="h1"
        title={t.editor.page.notFound}
        action={
          <Button component={NextLink} href="/products" color="inverse">
            {t.editor.page.backToProducts}
          </Button>
        }
      />
    </Box>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useMessages();
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          {t.common.retry}
        </Button>
      }
    >
      {t.editor.page.loadError}
    </Alert>
  );
}

/** The design's Loading-Editor: header, tabs, three form cards and the rail. */
export function EditorSkeleton() {
  const t = useMessages();
  return (
    <Stack
      role="status"
      aria-busy="true"
      aria-label={t.editor.page.loadingProduct}
      sx={{ gap: 6 }}
    >
      <Stack sx={{ gap: 3 }}>
        <Skeleton variant="rounded" width={160} height={10} />
        <Skeleton
          variant="rounded"
          height={28}
          sx={{ width: 360, maxWidth: '100%' }}
        />
        <Skeleton variant="rounded" width={220} height={14} />
      </Stack>
      <Box sx={{ pb: 3, borderBottom: 1, borderColor: 'divider' }}>
        <Skeleton variant="rounded" width={130} height={16} />
      </Box>
      <EditorColumns
        rail={
          <Card sx={{ p: 5, display: 'flex', gap: 4 }}>
            <Skeleton
              variant="rounded"
              width={104}
              height={104}
              sx={{ flex: 'none' }}
            />
            <Stack sx={{ flex: 1, gap: 2.5 }}>
              <Skeleton variant="rounded" height={12} />
              <Skeleton variant="rounded" height={12} width="70%" />
              <Skeleton variant="rounded" height={12} width="50%" />
            </Stack>
          </Card>
        }
      >
        <Stack sx={{ gap: 5 }}>
          {[0, 1, 2].map((card) => (
            <Card
              key={card}
              sx={{ p: 6, display: 'flex', flexDirection: 'column', gap: 4 }}
            >
              <Skeleton variant="rounded" width={160} height={16} />
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 4,
                }}
              >
                {[0, 1].map((field) => (
                  <Stack key={field} sx={{ gap: 2 }}>
                    <Skeleton variant="rounded" width={90} height={12} />
                    <Skeleton variant="rounded" height={44} />
                  </Stack>
                ))}
              </Box>
            </Card>
          ))}
        </Stack>
      </EditorColumns>
    </Stack>
  );
}
