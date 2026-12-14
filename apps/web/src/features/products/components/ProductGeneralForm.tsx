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
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { StatusPill } from '@/components/feedback/StatusPill';
import { useToast } from '@/components/feedback/Toaster';
import { describedBy, FormField } from '@/components/form/FormField';
import { useCurrentUser } from '@/features/auth/session';
import { useCategories } from '@/features/categories/api';
import { useCountries } from '@/features/countries/api';
import { ApiError } from '@/lib/api/client';
import {
  type CreateProductRequest,
  type Product,
  useCreateProduct,
  useUpdateProduct,
} from '../api';
import { DeleteProductDialog } from './DeleteProductDialog';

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
type Errors = Partial<Record<Field | 'identity', string>>;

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
  // Unique per form: Next keeps a page you leave in the document (hidden), so a
  // fixed id would also match the hidden copy and labels would point at it.
  const uid = useId();
  const ids = Object.fromEntries(
    FIELDS.map((field) => [field, `${uid}-${field}`]),
  ) as Record<Field, string>;
  const identityId = `${uid}-identity`;
  const isAdmin = useCurrentUser().data?.role === 'ADMIN';
  const categories = useCategories();
  const countries = useCountries();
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

  // Leaving the page (reload, close, another site) with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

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
    const missing = requiredMissing(values);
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
          toast.success('Changes saved.');
        },
        onError,
      });
    } else {
      create.mutate(body, {
        onSuccess: (created) => {
          // Next keeps this page, hidden: the next "New product" starts empty.
          setValues(baseline);
          toast.success(`Created “${created.name}”.`);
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
            label: `${product.category.name} (archived)`,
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
            Identification
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            <Box component="span" aria-hidden sx={{ color: 'error.main' }}>
              *
            </Box>{' '}
            Required to save
          </Typography>
        </Stack>
        <FormField
          id={ids.name}
          label="Product name"
          required
          error={errors.name}
        >
          <OutlinedInput
            id={ids.name}
            value={values.name}
            onChange={(event) => set('name')(event.target.value)}
            placeholder="e.g. Arctic Trail Shell Jacket"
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
              label={field === 'sku' ? 'SKU' : 'Serial number'}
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
            The SKU and serial number together must be unique.
          </Typography>
        )}
      </Section>

      <Section>
        <Typography variant="h3" component="h2">
          Classification &amp; origin
        </Typography>
        <Box sx={GRID}>
          <FormField
            id={ids.categoryId}
            label="Category"
            required
            error={errors.categoryId}
            hint={
              <>
                Only active categories are listed.
                {isAdmin && (
                  <>
                    {' '}
                    <Link
                      component={NextLink}
                      href="/categories"
                      sx={{ fontWeight: 600, color: 'text.primary' }}
                    >
                      Manage categories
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
                  Choose a category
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
            label={<NeededToPublish>Production date</NeededToPublish>}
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
            label={<NeededToPublish>Country of origin</NeededToPublish>}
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
              <option value="">Choose a country</option>
              {(countries.data ?? []).map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
              {/* The saved country, while the list is still loading. */}
              {!countries.data && product?.originCountry && (
                <option value={product.originCountry.code}>
                  {product.originCountry.name}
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
            <NeededToPublish>Description</NeededToPublish>
          </FormLabel>
          <FormHelperText
            id={`${ids.description}-hint`}
            error={false}
            sx={{ mt: -1 }}
          >
            Plain language for consumers.
          </FormHelperText>
          <OutlinedInput
            id={ids.description}
            multiline
            minRows={6}
            value={values.description}
            onChange={(event) => set('description')(event.target.value)}
            placeholder="What the product is, what it’s made for and how to care for it."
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
            {values.description.length.toLocaleString('en')} /{' '}
            {DESCRIPTION_MAX.toLocaleString('en')}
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
            Status
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Changes only when you publish.
          </Typography>
        </Stack>
        {product?.status === 'PUBLISHED' ? (
          <StatusPill tone="neutral">Published</StatusPill>
        ) : (
          <StatusPill tone="draft">Draft</StatusPill>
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
                Delete product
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
                Saved changes go live when you publish again.
              </Typography>
            )}
            <Button
              type="submit"
              color="inverse"
              loading={update.isPending}
              disabled={!dirty}
            >
              Save changes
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
            Cancel
          </Button>
          <Button type="submit" loading={create.isPending}>
            Create product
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
function requiredMissing(values: Values): Errors {
  const errors: Errors = {};
  if (!values.name.trim()) errors.name = 'Enter the product name.';
  if (!values.sku.trim()) errors.sku = 'Enter the SKU.';
  if (!values.serialNumber.trim())
    errors.serialNumber = 'Enter the serial number.';
  if (!values.categoryId) errors.categoryId = 'Choose a category.';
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
      errors.identity = issue.message;
    } else if (FIELDS.includes(issue.path as Field)) {
      errors[issue.path as Field] = issue.message;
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

/** A label with the design's grey "Needed to publish" tag after it. */
function NeededToPublish({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      {/* A space, or the label reads "Production dateNeeded to publish". */}{' '}
      <Box
        component="span"
        sx={{
          ml: '2px',
          px: '6px',
          py: '1px',
          borderRadius: '4px',
          bgcolor: 'dpp.neutral',
          color: 'text.secondary',
          fontSize: 11,
          fontWeight: 600,
          verticalAlign: '1px',
        }}
      >
        Needed to publish
      </Box>
    </>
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
