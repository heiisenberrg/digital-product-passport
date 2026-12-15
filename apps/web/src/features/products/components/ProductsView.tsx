'use client';

import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import MoreVertOutlined from '@mui/icons-material/MoreVertOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TableSortLabel from '@mui/material/TableSortLabel';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { type ReactNode, useRef, useState } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { EmptyState } from '@/components/feedback/EmptyState';
import { StatusPill } from '@/components/feedback/StatusPill';
import { PageHeader } from '@/components/layout/PageHeader';
import { useCurrentUser } from '@/features/auth/session';
import { ApiError } from '@/lib/api/client';
import { formatDayMonth } from '@/lib/format/date';
import { countOf, formatNumber } from '@/lib/format/number';
import { fileSrc, type ProductSummary, useProducts } from '../api';
import { DeleteProductDialog } from './DeleteProductDialog';
import { QrCodeDialog, QrCodeImage, type QrSubject } from './QrCodeDialog';

type SortKey = 'name' | 'sku' | 'status';
type Sort = { key: SortKey; direction: 'asc' | 'desc' } | null;

const COMPARE: Record<
  SortKey,
  (a: ProductSummary, b: ProductSummary) => number
> = {
  name: (a, b) => a.name.localeCompare(b.name),
  sku: (a, b) => a.sku.localeCompare(b.sku),
  status: (a, b) => a.status.localeCompare(b.status),
};

/** The Products page: every product, with its status and actions. */
export function ProductsView() {
  const products = useProducts();
  const isAdmin = useCurrentUser().data?.role === 'ADMIN';
  const [sort, setSort] = useState<Sort>(null);
  const [deleting, setDeleting] = useState<{
    key: number;
    open: boolean;
    product: ProductSummary;
  } | null>(null);
  const [showingQr, setShowingQr] = useState<{
    key: number;
    open: boolean;
    product: QrSubject;
  } | null>(null);
  const opened = useRef(0);

  const all = products.data ?? [];
  const rows = sort ? [...all].sort(sorter(sort)) : all;
  const published = all.filter((p) => p.status === 'PUBLISHED').length;

  const askDelete = (product: ProductSummary) =>
    setDeleting({ key: ++opened.current, open: true, product });
  const showQr = (product: QrSubject) =>
    setShowingQr({ key: ++opened.current, open: true, product });
  const actions = { isAdmin, onDelete: askDelete, onShowQr: showQr };

  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title="Products"
        subtitle={
          products.data ? (
            all.length === 0 ? (
              '0 products'
            ) : (
              `${countOf(all.length, 'product')} · ${published} published · ${countOf(all.length - published, 'draft')}`
            )
          ) : (
            <Skeleton width={280} />
          )
        }
        actions={all.length > 0 && <NewProductButton label="New product" />}
      />

      {products.isError ? (
        <Alert
          severity="error"
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={() => products.refetch()}
            >
              Try again
            </Button>
          }
        >
          Couldn’t load the products.
          {products.error instanceof ApiError &&
            ` Reference ${products.error.body.requestId}.`}
        </Alert>
      ) : products.isPending ? (
        <TableSkeleton />
      ) : all.length === 0 ? (
        <EmptyState
          icon={Inventory2Outlined}
          title="No products yet"
          action={<NewProductButton label="Create your first product" />}
        >
          Add a product with its materials, sustainability data, certifications
          and documents. Publishing it creates the passport and its QR code.
        </EmptyState>
      ) : (
        <>
          <Card
            sx={{ display: { xs: 'none', md: 'block' }, overflowX: 'auto' }}
          >
            <Table sx={{ minWidth: 900 }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: '8%' }}>Image</TableCell>
                  <SortableHead
                    label="Product name"
                    column="name"
                    sort={sort}
                    onSort={setSort}
                    width="28%"
                  />
                  <SortableHead
                    label="SKU"
                    column="sku"
                    sort={sort}
                    onSort={setSort}
                    width="14%"
                  />
                  <SortableHead
                    label="Status"
                    column="status"
                    sort={sort}
                    onSort={setSort}
                    width="13%"
                  />
                  <TableCell sx={{ width: '9%' }}>QR code</TableCell>
                  <TableCell align="right" sx={{ width: '9%' }}>
                    Total views
                  </TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <Thumb cover={product.coverImage} size={48} />
                    </TableCell>
                    <TableCell>
                      <Stack sx={{ gap: 0.5 }}>
                        <ProductLink product={product} />
                        <Typography
                          sx={{ fontSize: 13, color: 'text.secondary' }}
                        >
                          {placeOf(product)}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Typography variant="mono">{product.sku}</Typography>
                    </TableCell>
                    <TableCell>
                      <Stack sx={{ gap: 1, alignItems: 'flex-start' }}>
                        <ProductStatus status={product.status} />
                        <Typography
                          sx={{ fontSize: 12, color: 'text.secondary' }}
                        >
                          <StatusLine product={product} />
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      {product.passport ? (
                        <QrThumb
                          product={{ ...product, passport: product.passport }}
                          onShow={showQr}
                        />
                      ) : (
                        <Typography
                          sx={{ fontSize: 12, color: 'text.secondary' }}
                        >
                          On publish
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {product.passport ? (
                        <Typography variant="mono">
                          {formatNumber(product.views)}
                        </Typography>
                      ) : (
                        <Typography
                          variant="mono"
                          sx={{ color: 'text.secondary' }}
                        >
                          <span aria-hidden>—</span>
                          <Box component="span" sx={visuallyHidden}>
                            Not published
                          </Box>
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <RowActions product={product} {...actions} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <Stack
            component="ul"
            sx={{
              display: { xs: 'flex', md: 'none' },
              gap: 3,
              listStyle: 'none',
              m: 0,
              p: 0,
            }}
          >
            {rows.map((product) => (
              <ProductCard key={product.id} product={product} {...actions} />
            ))}
          </Stack>
        </>
      )}

      {deleting && (
        <DeleteProductDialog
          key={deleting.key}
          open={deleting.open}
          onClose={() =>
            setDeleting((current) => current && { ...current, open: false })
          }
          product={deleting.product}
        />
      )}
      {showingQr && (
        <QrCodeDialog
          key={showingQr.key}
          open={showingQr.open}
          onClose={() =>
            setShowingQr((current) => current && { ...current, open: false })
          }
          product={showingQr.product}
        />
      )}
    </Stack>
  );
}

function sorter({ key, direction }: NonNullable<Sort>) {
  const sign = direction === 'asc' ? 1 : -1;
  return (a: ProductSummary, b: ProductSummary) => sign * COMPARE[key](a, b);
}

/** "Apparel · Portugal"; an archived category says so. */
function placeOf(product: ProductSummary): string {
  const category = product.category.archived
    ? `${product.category.name} (archived)`
    : product.category.name;
  return product.originCountry
    ? `${category} · ${product.originCountry.name}`
    : category;
}

function NewProductButton({ label }: { label: string }) {
  return (
    <Button
      component={NextLink}
      href="/products/new"
      startIcon={<AddOutlined />}
    >
      {label}
    </Button>
  );
}

/** "v2 · 14 Sep" once published (the live version and when); "Edited 14 Sep" on a draft. */
function StatusLine({ product }: { product: ProductSummary }) {
  const { passport } = product;
  return passport ? (
    <>
      v{passport.version} · {formatDayMonth(new Date(passport.publishedAt))}
    </>
  ) : (
    <>Edited {formatDayMonth(new Date(product.updatedAt))}</>
  );
}

function ProductStatus({ status }: { status: ProductSummary['status'] }) {
  return status === 'PUBLISHED' ? (
    <StatusPill tone="neutral">Published</StatusPill>
  ) : (
    <StatusPill tone="draft">Draft</StatusPill>
  );
}

function ProductLink({
  product,
  fontSize = 14,
}: {
  product: ProductSummary;
  fontSize?: number;
}) {
  return (
    <Link
      component={NextLink}
      href={`/products/${product.id}/edit`}
      underline="hover"
      sx={{ fontSize, fontWeight: 600, color: 'text.primary' }}
    >
      {product.name}
    </Link>
  );
}

/**
 * The cover image, or a placeholder until there is one. Decorative: the
 * product's name sits beside it.
 */
function Thumb({
  cover,
  size,
}: {
  cover: ProductSummary['coverImage'];
  size: number;
}) {
  if (cover) {
    return (
      <Box
        component="img"
        src={fileSrc(cover.url)}
        alt=""
        loading="lazy"
        sx={{
          width: size,
          height: size,
          flex: 'none',
          borderRadius: '8px',
          objectFit: 'cover',
          bgcolor: 'dpp.neutral',
          display: 'block',
        }}
      />
    );
  }
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flex: 'none',
        borderRadius: '8px',
        bgcolor: 'dpp.neutral',
        color: 'text.secondary',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <ImageOutlined sx={{ fontSize: 20 }} />
    </Box>
  );
}

function SortableHead({
  label,
  column,
  sort,
  onSort,
  width,
}: {
  label: string;
  column: SortKey;
  sort: Sort;
  onSort: (sort: Sort) => void;
  width: string;
}) {
  const active = sort?.key === column;
  const direction = active ? sort.direction : 'asc';
  return (
    <TableCell
      sortDirection={active ? direction : false}
      sx={{ width, py: 0, px: 2 }}
    >
      <TableSortLabel
        active={active}
        direction={direction}
        onClick={() =>
          onSort({
            key: column,
            direction: active && direction === 'asc' ? 'desc' : 'asc',
          })
        }
        sx={{ minHeight: 44, px: 2, borderRadius: '6px' }}
      >
        {label}
      </TableSortLabel>
    </TableCell>
  );
}

interface ActionProps {
  product: ProductSummary;
  isAdmin: boolean;
  onDelete: (product: ProductSummary) => void;
  onShowQr: (product: QrSubject) => void;
}

/** A published row's QR code, small: opens the QR dialog. */
function QrThumb({
  product,
  onShow,
}: {
  product: QrSubject;
  onShow: (product: QrSubject) => void;
}) {
  return (
    <ButtonBase
      aria-label={`Show QR code for ${product.name}`}
      onClick={() => onShow(product)}
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: '6px',
        bgcolor: 'common.white',
        overflow: 'hidden',
      }}
    >
      <QrCodeImage productId={product.id} size={44} />
    </ButtonBase>
  );
}

/** A draft's action that needs a passport: disabled, with the reason. */
function NotYet({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip title="Available after publishing">
      <span>
        <IconButton
          disabled
          aria-label={`${label} (available after publishing)`}
        >
          {children}
        </IconButton>
      </span>
    </Tooltip>
  );
}

function RowActions({ product, isAdmin, onDelete, onShowQr }: ActionProps) {
  const { passport } = product;
  return (
    <Box sx={{ display: 'inline-flex', gap: 0.5 }}>
      <IconButton
        component={NextLink}
        href={`/products/${product.id}/edit`}
        aria-label={`Edit ${product.name}`}
      >
        <EditOutlined sx={{ fontSize: 20 }} />
      </IconButton>
      {product.passport ? (
        <IconButton
          component="a"
          href={product.passport.url}
          target="_blank"
          rel="noopener"
          aria-label={`Open the passport of ${product.name} (opens in a new tab)`}
        >
          <OpenInNewOutlined sx={{ fontSize: 20 }} />
        </IconButton>
      ) : (
        <NotYet label="Open passport">
          <OpenInNewOutlined sx={{ fontSize: 20 }} />
        </NotYet>
      )}
      {passport ? (
        <IconButton
          aria-label={`Download QR code for ${product.name}`}
          onClick={() => onShowQr({ ...product, passport })}
        >
          <DownloadOutlined sx={{ fontSize: 20 }} />
        </IconButton>
      ) : (
        <NotYet label="Download QR code">
          <DownloadOutlined sx={{ fontSize: 20 }} />
        </NotYet>
      )}
      {isAdmin && (
        <IconButton
          aria-label={`Delete ${product.name}`}
          onClick={() => onDelete(product)}
          sx={{ color: 'error.main' }}
        >
          <DeleteOutlined sx={{ fontSize: 20 }} />
        </IconButton>
      )}
    </Box>
  );
}

/** Phones: one card per product, its actions in a menu. */
function ProductCard({ product, isAdmin, onDelete, onShowQr }: ActionProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { passport } = product;
  const menuId = `actions-${product.id}`;
  return (
    <Card
      component="li"
      sx={{ p: 3, display: 'flex', gap: 3, alignItems: 'center' }}
    >
      <Thumb cover={product.coverImage} size={56} />
      <Stack sx={{ flex: 1, minWidth: 0, gap: 1 }}>
        <ProductLink product={product} fontSize={15} />
        <Typography
          variant="mono"
          sx={{ fontSize: 12, color: 'text.secondary' }}
        >
          {product.sku}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
          <ProductStatus status={product.status} />
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
            <StatusLine product={product} />
          </Typography>
        </Box>
      </Stack>
      <IconButton
        size="large"
        aria-label={`More actions for ${product.name}`}
        aria-haspopup="menu"
        aria-expanded={anchor ? 'true' : undefined}
        aria-controls={anchor ? menuId : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <MoreVertOutlined />
      </IconButton>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          list: { 'aria-label': `Actions for ${product.name}` },
        }}
      >
        <MenuItem component={NextLink} href={`/products/${product.id}/edit`}>
          Edit
        </MenuItem>
        {product.passport ? (
          <MenuItem
            component="a"
            href={product.passport.url}
            target="_blank"
            rel="noopener"
            onClick={() => setAnchor(null)}
          >
            Open passport
          </MenuItem>
        ) : (
          <MenuItem disabled>Open passport · after publishing</MenuItem>
        )}
        {passport ? (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              onShowQr({ ...product, passport });
            }}
          >
            Download QR code
          </MenuItem>
        ) : (
          <MenuItem disabled>Download QR code · after publishing</MenuItem>
        )}
        {isAdmin && (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              onDelete(product);
            }}
            sx={{ color: 'error.main' }}
          >
            Delete
          </MenuItem>
        )}
      </Menu>
    </Card>
  );
}

function TableSkeleton() {
  return (
    <Card
      role="status"
      aria-busy="true"
      aria-label="Loading products"
      sx={{ overflowX: 'auto' }}
    >
      <Stack sx={{ p: 4, gap: 4 }}>
        {[220, 180, 240, 200].map((width) => (
          <Box
            key={width}
            sx={{ display: 'flex', alignItems: 'center', gap: 4 }}
          >
            <Skeleton variant="rounded" width={48} height={48} />
            <Box sx={{ flex: 1 }}>
              <Skeleton width={width} height={16} />
              <Skeleton width={120} height={14} />
            </Box>
            <Skeleton
              variant="rounded"
              width={140}
              height={28}
              sx={{ display: { xs: 'none', md: 'block' } }}
            />
          </Box>
        ))}
      </Stack>
    </Card>
  );
}
