'use client';

import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Link from '@mui/material/Link';
import OutlinedInput from '@mui/material/OutlinedInput';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, type ReactNode, useId, useRef, useState } from 'react';
import { ApiText } from '@/components/feedback/ApiText';
import { StatusPill } from '@/components/feedback/StatusPill';
import { useToast } from '@/components/feedback/Toaster';
import { describedBy, FormField } from '@/components/form/FormField';
import { useLeaveWarning } from '@/components/form/useLeaveWarning';
import { useCurrentUser } from '@/features/auth/session';
import { useCategories } from '@/features/categories/api';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import type { Messages } from '@/i18n/messages';
import { ApiError } from '@/lib/api/client';
import {
  type CreateProductRequest,
  type Product,
  useCreateProduct,
  useUpdateProduct,
} from '../api';
import { DeleteProductDialog } from './DeleteProductDialog';
import { NeededToPublish } from './NeededToPublish';
import { ProductStatus } from './ProductsView';
import { useCountryOptions } from './useCountryOptions';

/** The form's values, all text: '' means "not set". */
interface Values {
  name: string;
  sku: string;
  serialNumber: string;
  categoryId: string;
  description: string;
  productionDate: string;
  originCountryCode: string;
}
type Field = keyof Values;
/** `identity`: the SKU and serial number pair is taken (one message for both). */
type Errors = Partial<Record<Field | 'identity', ReactNode>>;

/** The fields in the order the form shows them: the first invalid one gets focus. */
const FIELDS: Field[] = [
  'name',
  'sku',
  'serialNumber',
  'categoryId',
  'productionDate',
  'originCountryCode',
  'description',
];
const DESCRIPTION_MAX = 2000;

interface ProductGeneralFormProps {
  /** The product to edit; without one, the form creates a product. */
  product?: Product;
}

/** The General information tab: identification, classification, description. */
export function ProductGeneralForm({ product }: ProductGeneralFormProps) {
  const router = useRouter();
  const toast = useToast();
  const t = useMessages();
  const words = t.editor.general;
  const fmt = useFormats();
  // Unique per form: Next keeps a page you leave in the document (hidden), so a
  // fixed id would also match the hidden copy and labels would point at it.
  const uid = useId();
  const ids = Object.fromEntries(
    FIELDS.map((field) => [field, `${uid}-${field}`]),
  ) as Record<Field, string>;
  const identityId = `${uid}-identity`;
  const isAdmin = useCurrentUser().data?.role === 'ADMIN';
  const categories = useCategories();
  const countries = useCountryOptions();
  const create = useCreateProduct();
  const update = useUpdateProduct(product?.id ?? '');
  const [baseline, setBaseline] = useState(() => valuesOf(product));
  const [values, setValues] = useState(baseline);
  const [errors, setErrors] = useState<Errors>({});
  const [deleting, setDeleting] = useState<{
    key: number;
    open: boolean;
  } | null>(null);
  const opened = useRef(0);
  const dirty = (Object.keys(values) as Field[]).some(
    (field) => values[field] !== baseline[field],
  );

  useLeaveWarning(dirty);

  const set = (field: Field) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current, [field]: undefined };
      if (field === 'sku' || field === 'serialNumber')
        next.identity = undefined;
      return next;
    });
  };

  const show = (found: Errors) => {
    setErrors(found);
    const first = FIELDS.find((field) => found[field]);
    const target = first ? ids[first] : found.identity ? ids.sku : undefined;
    // After React has drawn the messages, so the field is announced with its error.
    if (target)
      requestAnimationFrame(() => document.getElementById(target)?.focus());
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const missing = requiredMissing(values, words);
    if (Object.keys(missing).length > 0) return show(missing);

    const onError = (error: unknown) => {
      const fromServer = fieldErrorsOf(error);
      if (fromServer) show(fromServer);
      else toast.error(error);
    };
    const body = bodyOf(values);
    if (product) {
      update.mutate(body, {
        onSuccess: (saved) => {
          const next = valuesOf(saved);
          setBaseline(next);
          setValues(next);
          toast.success(t.editor.changesSaved);
        },
        onError,
      });
    } else {
      create.mutate(body, {
        onSuccess: (created) => {
          // Next keeps this page, hidden: the next "New product" starts empty.
          setValues(baseline);
          toast.success(words.created(created.name));
          router.replace(`/products/${created.id}/edit`);
        },
        onError,
      });
    }
  };

  const categoryOptions = [
    // A product keeps a category archived after it was chosen; it stays selectable.
    ...(product?.category.archived
      ? [
          {
            id: product.category.id,
            label: words.archivedCategory(product.category.name),
          },
        ]
      : []),
    ...(categories.data ?? [])
      .filter((category) => !category.archivedAt)
      .map((category) => ({ id: category.id, label: category.name })),
  ];
  if (product && !categoryOptions.some((o) => o.id === product.category.id)) {
    // The list is still loading: show the saved category meanwhile.
    categoryOptions.unshift({
      id: product.category.id,
      label: product.category.name,
    });
  }

  return (
    <Box
      component="form"
      noValidate
      onSubmit={submit}
      sx={{ display: 'flex', flexDirection: 'column', gap: 5 }}
    >
      <Section>
        <Stack sx={{ gap: 1 }}>
          <Typography variant="h3" component="h2">
            {words.identification}
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            <Box component="span" aria-hidden sx={{ color: 'error.main' }}>
              *
            </Box>{' '}
            {words.requiredToSave}
          </Typography>
        </Stack>
        <FormField
          id={ids.name}
          label={words.name}
          required
          error={errors.name}
        >
          <OutlinedInput
            id={ids.name}
            value={values.name}
            onChange={(event) => set('name')(event.target.value)}
            placeholder={words.namePlaceholder}
            inputProps={{
              maxLength: 120,
              'aria-describedby': describedBy(ids.name, errors.name),
            }}
          />
        </FormField>
        <Box sx={GRID}>
          {(['sku', 'serialNumber'] as const).map((field) => (
            <FormField
              key={field}
              id={ids[field]}
              label={field === 'sku' ? 'SKU' : t.common.serialNumber}
              required
              error={errors[field]}
            >
              <OutlinedInput
                id={ids[field]}
                value={values[field]}
                onChange={(event) => set(field)(event.target.value)}
                error={Boolean(errors[field] ?? errors.identity)}
                sx={{
                  '& input': { fontFamily: 'var(--font-mono), monospace' },
                }}
                inputProps={{
                  maxLength: 64,
                  spellCheck: false,
                  autoCapitalize: 'characters',
                  'aria-describedby': [
                    describedBy(ids[field], errors[field]),
                    identityId,
                  ]
                    .filter(Boolean)
                    .join(' '),
                }}
              />
            </FormField>
          ))}
        </Box>
        {errors.identity ? (
          <ErrorText id={identityId}>{errors.identity}</ErrorText>
        ) : (
          <Typography
            id={identityId}
            sx={{ mt: -2, fontSize: 13, color: 'text.secondary' }}
          >
            {words.identityHint}
          </Typography>
        )}
      </Section>

      <Section>
        <Typography variant="h3" component="h2">
          {words.classification}
        </Typography>
        <Box sx={GRID}>
          <FormField
            id={ids.categoryId}
            label={words.category}
            required
            error={errors.categoryId}
            hint={
              <>
                {words.activeCategoriesOnly}
                {isAdmin && (
                  <>
                    {' '}
                    <Link
                      component={NextLink}
                      href="/categories"
                      sx={{ fontWeight: 600, color: 'text.primary' }}
                    >
                      {words.manageCategories}
                    </Link>
                  </>
                )}
              </>
            }
          >
            <Select
              native
              value={values.categoryId}
              onChange={(event) => set('categoryId')(event.target.value)}
              input={<OutlinedInput />}
              sx={NATIVE_SELECT}
              inputProps={{
                id: ids.categoryId,
                'aria-describedby': describedBy(
                  ids.categoryId,
                  errors.categoryId,
                  true,
                ),
              }}
            >
              {!values.categoryId && (
                <option value="" disabled>
                  {words.categoryPlaceholder}
                </option>
              )}
              {categoryOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField
            id={ids.productionDate}
            label={<NeededToPublish>{words.productionDate}</NeededToPublish>}
            error={errors.productionDate}
          >
            <OutlinedInput
              id={ids.productionDate}
              type="date"
              value={values.productionDate}
              onChange={(event) => set('productionDate')(event.target.value)}
              inputProps={{
                'aria-describedby': describedBy(
                  ids.productionDate,
                  errors.productionDate,
                ),
              }}
            />
          </FormField>
          <FormField
            id={ids.originCountryCode}
            label={
              <NeededToPublish>{t.common.countryOfOrigin}</NeededToPublish>
            }
            error={errors.originCountryCode}
          >
            <Select
              native
              value={values.originCountryCode}
              onChange={(event) => set('originCountryCode')(event.target.value)}
              input={<OutlinedInput />}
              sx={NATIVE_SELECT}
              inputProps={{
                id: ids.originCountryCode,
                'aria-describedby': describedBy(
                  ids.originCountryCode,
                  errors.originCountryCode,
                ),
              }}
            >
              <option value="">{words.countryPlaceholder}</option>
              {(countries ?? []).map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
              {/* The saved country, while the list is still loading. */}
              {!countries && product?.originCountry && (
                <option value={product.originCountry.code}>
                  {fmt.country(product.originCountry)}
                </option>
              )}
            </Select>
          </FormField>
        </Box>
      </Section>

      <Section gap={2.5}>
        <FormControl
          error={Boolean(errors.description)}
          fullWidth
          sx={{ gap: 2.5 }}
        >
          <FormLabel
            htmlFor={ids.description}
            sx={{ fontSize: 17, fontWeight: 600 }}
          >
            <NeededToPublish>{words.description}</NeededToPublish>
          </FormLabel>
          <FormHelperText
            id={`${ids.description}-hint`}
            error={false}
            sx={{ mt: -1 }}
          >
            {words.descriptionHint}
          </FormHelperText>
          <OutlinedInput
            id={ids.description}
            multiline
            minRows={6}
            value={values.description}
            onChange={(event) => set('description')(event.target.value)}
            placeholder={words.descriptionPlaceholder}
            inputProps={{
              maxLength: DESCRIPTION_MAX,
              'aria-describedby': describedBy(
                ids.description,
                errors.description,
                true,
              ),
            }}
          />
          {errors.description && (
            <ErrorText id={`${ids.description}-error`}>
              {errors.description}
            </ErrorText>
          )}
          <Typography
            sx={{
              alignSelf: 'flex-end',
              fontSize: 12,
              color: 'text.secondary',
            }}
          >
            {fmt.number(values.description.length)} /{' '}
            {fmt.number(DESCRIPTION_MAX)}
          </Typography>
        </FormControl>
      </Section>

      <Card
        sx={{
          p: '20px 24px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 3,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Stack sx={{ gap: 0.5 }}>
          <Typography variant="h5" component="h2">
            {words.status}
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            {words.statusHint}
          </Typography>
        </Stack>
        {product ? (
          <ProductStatus product={product} />
        ) : (
          <StatusPill tone="draft">{t.common.status.draft}</StatusPill>
        )}
      </Card>

      {product ? (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 3,
          }}
        >
          <div>
            {isAdmin && (
              <Button
                variant="outlined"
                color="error"
                startIcon={<DeleteOutlined />}
                onClick={() =>
                  setDeleting({ key: ++opened.current, open: true })
                }
                sx={{ borderColor: 'dpp.dangerBorder', fontWeight: 600 }}
              >
                {t.editor.deleteProduct}
              </Button>
            )}
          </div>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 3,
            }}
          >
            {product.status === 'PUBLISHED' && (
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                {t.editor.liveOnPublish}
              </Typography>
            )}
            <Button
              type="submit"
              color="inverse"
              loading={update.isPending}
              disabled={!dirty}
            >
              {t.editor.saveChanges}
            </Button>
          </Box>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 3 }}>
          <Button
            component={NextLink}
            href="/products"
            variant="outlined"
            color="inherit"
          >
            {t.common.cancel}
          </Button>
          <Button type="submit" loading={create.isPending}>
            {words.create}
          </Button>
        </Box>
      )}

      {product && deleting && (
        <DeleteProductDialog
          key={deleting.key}
          open={deleting.open}
          onClose={() =>
            setDeleting((current) => current && { ...current, open: false })
          }
          product={product}
          onDeleted={() => router.replace('/products')}
        />
      )}
    </Box>
  );
}

function valuesOf(product?: Product): Values {
  return {
    name: product?.name ?? '',
    sku: product?.sku ?? '',
    serialNumber: product?.serialNumber ?? '',
    categoryId: product?.category.id ?? '',
    description: product?.description ?? '',
    productionDate: product?.productionDate ?? '',
    originCountryCode: product?.originCountry?.code ?? '',
  };
}

/** Every field, blanks as null: the same body creates or saves. */
function bodyOf(values: Values): CreateProductRequest {
  return {
    name: values.name,
    sku: values.sku,
    serialNumber: values.serialNumber,
    categoryId: values.categoryId,
    description: values.description.trim() || null,
    productionDate: values.productionDate || null,
    originCountryCode: values.originCountryCode || null,
  };
}

/** The API's own messages for the fields needed to save, checked before sending. */
function requiredMissing(
  values: Values,
  words: Messages['editor']['general'],
): Errors {
  const errors: Errors = {};
  if (!values.name.trim()) errors.name = words.enterName;
  if (!values.sku.trim()) errors.sku = words.enterSku;
  if (!values.serialNumber.trim())
    errors.serialNumber = words.enterSerialNumber;
  if (!values.categoryId) errors.categoryId = words.chooseCategory;
  return errors;
}

/** The API's field errors, by field; null when the error isn't about fields. */
function fieldErrorsOf(error: unknown): Errors | null {
  if (!(error instanceof ApiError)) return null;
  const errors: Errors = {};
  for (const issue of error.body.errors ?? []) {
    if (
      error.status === 409 &&
      (issue.path === 'sku' || issue.path === 'serialNumber')
    ) {
      errors.identity = <ApiText>{issue.message}</ApiText>;
    } else if (FIELDS.includes(issue.path as Field)) {
      errors[issue.path as Field] = <ApiText>{issue.message}</ApiText>;
    }
  }
  return Object.keys(errors).length > 0 ? errors : null;
}

const GRID = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: 4,
} as const;

/** Room for the arrow: the theme's input padding would otherwise run under it. */
const NATIVE_SELECT = {
  '& select.MuiNativeSelect-select': { pr: '32px' },
} as const;

function Section({
  gap = 4.5,
  children,
}: {
  gap?: number;
  children: ReactNode;
}) {
  return (
    <Card
      component="section"
      sx={{ p: 6, display: 'flex', flexDirection: 'column', gap }}
    >
      {children}
    </Card>
  );
}

function ErrorText({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Typography
      id={id}
      role="alert"
      sx={{
        mt: -2,
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        fontSize: 13,
        lineHeight: '18px',
        color: 'error.main',
      }}
    >
      <ErrorOutlineOutlined sx={{ fontSize: 16 }} />
      {children}
    </Typography>
  );
}
