'use client';

import AddOutlined from '@mui/icons-material/AddOutlined';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useRef, useState } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import { ApiError } from '@/lib/api/client';
import { type Category, useCategories } from '../api';
import { ArchiveCategoryDialog } from './ArchiveCategoryDialog';
import { CategoryNameDialog } from './CategoryNameDialog';

type DialogState = { key: number; open: boolean } & (
  | { kind: 'add' }
  | { kind: 'rename'; category: Category }
  | { kind: 'archive'; category: Category }
);

type DialogRequest =
  { kind: 'add' } | { kind: 'rename' | 'archive'; category: Category };

const ROW_ACTION = { minHeight: 36, px: 4, fontSize: 13 } as const;

/** The Categories page: active categories, the archived ones, and the three dialogs. */
export function CategoriesView() {
  const t = useMessages();
  const words = t.admin.categories;
  const categories = useCategories();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const opened = useRef(0);

  // Each opening mounts a fresh dialog (new key), so no input or error lingers.
  // Closing only flips `open`: the content stays while the dialog fades out.
  const openDialog = (request: DialogRequest) =>
    setDialog({ ...request, key: ++opened.current, open: true } as DialogState);
  const closeDialog = () =>
    setDialog((current) => current && { ...current, open: false });

  const all = categories.data ?? [];
  const active = all.filter((category) => !category.archivedAt);
  const archived = all.filter((category) => category.archivedAt);
  const addButton = (
    <Button
      startIcon={<AddOutlined />}
      onClick={() => openDialog({ kind: 'add' })}
    >
      {words.add}
    </Button>
  );

  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title={t.common.categories}
        subtitle={
          categories.data ? (
            `${words.count(active.length)} · ${t.admin.adminOnly}`
          ) : (
            <Skeleton width={280} />
          )
        }
        actions={addButton}
      />

      {categories.isError ? (
        <Alert
          severity="error"
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={() => categories.refetch()}
            >
              {t.common.retry}
            </Button>
          }
        >
          {words.loadFailed}
          {categories.error instanceof ApiError &&
            ` ${t.admin.reference(categories.error.body.requestId)}`}
        </Alert>
      ) : categories.isPending ? (
        <TableSkeleton />
      ) : active.length === 0 ? (
        <EmptyState
          icon={LocalOfferOutlined}
          title={words.emptyTitle}
          action={addButton}
        >
          {words.emptyBody}
        </EmptyState>
      ) : (
        <Card sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: '50%' }}>{t.admin.name}</TableCell>
                <TableCell sx={{ ...WIDE_ONLY, width: '22%' }}>
                  {t.common.products}
                </TableCell>
                <TableCell align="right">{t.admin.actions}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {active.map((category) => (
                <TableRow key={category.id}>
                  <TableCell
                    component="th"
                    scope="row"
                    sx={{ fontWeight: 500 }}
                  >
                    {category.name}
                    {/* On phones the count sits under the name: no room for a column. */}
                    <Box component="span" sx={NARROW_ONLY}>
                      {words.productCount(category.productCount)}
                    </Box>
                  </TableCell>
                  <TableCell sx={WIDE_ONLY}>
                    {words.productCount(category.productCount)}
                  </TableCell>
                  <TableCell align="right">
                    <Box sx={{ display: 'inline-flex', gap: 1.5 }}>
                      <Button
                        variant="outlined"
                        color="inherit"
                        aria-label={words.renameCategory(category.name)}
                        onClick={() => openDialog({ kind: 'rename', category })}
                        sx={ROW_ACTION}
                      >
                        {words.rename}
                      </Button>
                      <Button
                        variant="outlined"
                        color="inherit"
                        aria-label={words.archiveCategory(category.name)}
                        onClick={() =>
                          openDialog({ kind: 'archive', category })
                        }
                        sx={ROW_ACTION}
                      >
                        {words.archive}
                      </Button>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {archived.length > 0 && <ArchivedCategories categories={archived} />}

      {dialog?.kind === 'archive' && (
        <ArchiveCategoryDialog
          key={dialog.key}
          open={dialog.open}
          onClose={closeDialog}
          category={dialog.category}
        />
      )}
      {(dialog?.kind === 'add' || dialog?.kind === 'rename') && (
        <CategoryNameDialog
          key={dialog.key}
          open={dialog.open}
          onClose={closeDialog}
          category={dialog.kind === 'rename' ? dialog.category : undefined}
        />
      )}
    </Stack>
  );
}

/** The Products column shows from 600px (MUI `sm`); below, the count goes under the name. */
const WIDE_ONLY = { display: { xs: 'none', sm: 'table-cell' } } as const;
const NARROW_ONLY = {
  display: { xs: 'block', sm: 'none' },
  mt: '2px',
  fontSize: 12,
  fontWeight: 400,
  color: 'text.secondary',
} as const;

/** Collapsed by default. No actions: an archived category stays archived. */
function ArchivedCategories({ categories }: { categories: Category[] }) {
  const t = useMessages();
  const fmt = useFormats();
  return (
    <Accordion
      disableGutters
      sx={{ borderRadius: '12px !important', '&::before': { display: 'none' } }}
      slotProps={{ heading: { component: 'h2' } }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreOutlined />}
        sx={{ minHeight: 48, px: 4, fontSize: 14, fontWeight: 600 }}
      >
        {t.admin.categories.archivedCount(categories.length)}
      </AccordionSummary>
      <AccordionDetails sx={{ px: 4, py: 0 }}>
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {categories.map((category) => (
            <Box
              component="li"
              key={category.id}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 3,
                pt: 3,
                pb: 3.5,
                borderTop: 1,
                borderColor: 'dpp.separator',
                fontSize: 14,
              }}
            >
              <Box component="span" sx={{ fontWeight: 500 }}>
                {category.name}
              </Box>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {t.admin.categories.archivedOn(
                  fmt.shortDate(new Date(category.archivedAt!)),
                )}
              </Typography>
            </Box>
          ))}
        </Box>
      </AccordionDetails>
    </Accordion>
  );
}

function TableSkeleton() {
  const t = useMessages();
  return (
    <Card
      role="status"
      aria-busy="true"
      aria-label={t.admin.categories.loading}
      sx={{ overflowX: 'auto' }}
    >
      <Table>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: '50%' }}>{t.admin.name}</TableCell>
            <TableCell sx={{ ...WIDE_ONLY, width: '22%' }}>
              {t.common.products}
            </TableCell>
            <TableCell align="right">{t.admin.actions}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {[160, 120, 180, 140].map((width) => (
            <TableRow key={width}>
              <TableCell sx={{ py: 3.5 }}>
                <Skeleton width={width} height={14} />
              </TableCell>
              <TableCell sx={{ ...WIDE_ONLY, py: 3.5 }}>
                <Skeleton width={72} height={14} />
              </TableCell>
              <TableCell align="right" sx={{ py: 3.5 }}>
                <Skeleton
                  variant="rounded"
                  width={150}
                  height={28}
                  sx={{ ml: 'auto' }}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
