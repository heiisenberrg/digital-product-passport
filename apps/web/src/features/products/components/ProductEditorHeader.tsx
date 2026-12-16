'use client';

import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import MoreHorizOutlined from '@mui/icons-material/MoreHorizOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import Box from '@mui/material/Box';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { StatusPill } from '@/components/feedback/StatusPill';
import { useCurrentUser } from '@/features/auth/session';
import { PdfButton } from '@/features/passports/components/PdfButton';
import { VersionHistoryDrawer } from '@/features/versions/components/VersionHistoryDrawer';
import { useMessages } from '@/i18n/I18nProvider';
import type { PassportBrief, Product, PublishReadiness } from '../api';
import { type EditorSection, SECTIONS } from '../sections';
import { DeleteProductDialog } from './DeleteProductDialog';
import { ChangesPendingLink } from './ProductsView';
import { PublishDialog, type PublishStep } from './PublishDialog';
import { QrCodeDialog } from './QrCodeDialog';
import { UnpublishDialog } from './UnpublishDialog';

export type { EditorSection } from '../sections';

type ProductEditorHeaderProps =
  | { mode: 'new' }
  | {
      mode: 'edit';
      product: Product;
      section: EditorSection;
      /** Undefined while it loads. */
      readiness: PublishReadiness | undefined;
    };

/** Breadcrumb, title, status and the section links of the product editor. */
export function ProductEditorHeader(props: ProductEditorHeaderProps) {
  const t = useMessages();
  const words = t.editor.header;
  const title = props.mode === 'new' ? words.newProduct : props.product.name;
  const locked = props.mode === 'new' && SECTIONS.length > 1;

  return (
    <Stack sx={{ gap: 4 }}>
      <Breadcrumbs aria-label={words.breadcrumb} sx={{ fontSize: 13 }}>
        <Link
          component={NextLink}
          href="/products"
          underline="hover"
          sx={{ color: 'text.primary', fontWeight: 500 }}
        >
          {t.common.products}
        </Link>
        <Typography
          aria-current="page"
          sx={{ fontSize: 13, color: 'text.secondary' }}
        >
          {title}
        </Typography>
      </Breadcrumbs>

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 4,
        }}
      >
        <Stack sx={{ gap: 2, minWidth: 0 }}>
          <Typography variant="h1" sx={{ overflowWrap: 'anywhere' }}>
            {title}
          </Typography>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 2.5,
              fontSize: 13,
              color: 'text.secondary',
            }}
          >
            {props.mode === 'new' ? (
              <span>{words.newProductHint}</span>
            ) : (
              <>
                {props.product.passport?.status === 'WITHDRAWN' ? (
                  <StatusPill tone="withdrawn">
                    {words.draftWithdrawn}
                  </StatusPill>
                ) : props.product.changesPending ? (
                  <ChangesPendingLink productId={props.product.id} />
                ) : props.product.passport ? (
                  <StatusPill tone="neutral">
                    {words.publishedVersion(props.product.passport.version)}
                  </StatusPill>
                ) : (
                  <>
                    <StatusPill tone="draft">
                      {t.common.status.draft}
                    </StatusPill>
                    <span>{words.neverPublished}</span>
                  </>
                )}
                <Typography variant="mono">{props.product.sku}</Typography>
              </>
            )}
          </Box>
        </Stack>
        {props.mode === 'edit' && (
          <EditorActions product={props.product} readiness={props.readiness} />
        )}
      </Box>

      <Box
        component="nav"
        aria-label={words.sections}
        sx={{
          display: 'flex',
          gap: 1,
          borderBottom: 1,
          borderColor: 'divider',
          overflowX: 'auto',
        }}
      >
        {SECTIONS.map((section) => {
          if (props.mode === 'new' && section.key !== 'general') {
            return (
              <Box
                key={section.key}
                component="span"
                aria-disabled="true"
                title={words.createFirst}
                sx={{ ...TAB, color: 'text.disabled', cursor: 'not-allowed' }}
              >
                {t.catalogue.sections[section.key]}
              </Box>
            );
          }
          const current =
            props.mode === 'new'
              ? section.key === 'general'
              : section.key === props.section;
          const href =
            props.mode === 'new'
              ? '/products/new'
              : `/products/${props.product.id}${section.path}`;
          return (
            <Box
              key={section.key}
              component={NextLink}
              href={href}
              aria-current={current ? 'page' : undefined}
              sx={{
                ...TAB,
                color: current ? 'text.primary' : 'dpp.textBody',
                fontWeight: current ? 600 : 500,
                borderBottomColor: current ? 'text.primary' : 'transparent',
              }}
            >
              {t.catalogue.sections[section.key]}
            </Box>
          );
        })}
      </Box>
      {locked && (
        <Typography sx={{ mt: -2, fontSize: 13, color: 'text.secondary' }}>
          {words.createFirstToUnlock}
        </Typography>
      )}
    </Stack>
  );
}

const TAB = {
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: 44,
  px: '14px',
  mb: '-1px',
  fontSize: 14,
  whiteSpace: 'nowrap',
  textDecoration: 'none',
  borderBottom: '3px solid transparent',
} as const;

/**
 * "3 things needed to publish" (when it can't be yet), Version history (once
 * published), Export PDF (while the passport is live), Open passport, and
 * Publish v{next}, which always names the
 * version it will create. Publish stays enabled while something is missing: it
 * opens the list of what is. Administrators also get More actions on a
 * published product: Version history, Unpublish and Delete product.
 */
function EditorActions({
  product,
  readiness,
}: {
  product: Product;
  readiness: PublishReadiness | undefined;
}) {
  const [dialog, setDialog] = useState<{
    key: number;
    open: boolean;
    step: PublishStep;
  } | null>(null);
  const [qr, setQr] = useState<{
    key: number;
    open: boolean;
    passport: PassportBrief;
  } | null>(null);
  const blocked = readiness !== undefined && !readiness.ready;
  const nextVersion = (product.passport?.version ?? 0) + 1;
  // An unpublished product keeps its passport, withdrawn: its link is gone.
  const live = product.passport?.status === 'ACTIVE' ? product.passport : null;
  const isAdmin = useCurrentUser().data?.role === 'ADMIN';
  const router = useRouter();
  // Kept here, not in the menu: the menu goes once the product is unpublished,
  // and its dialog must still close in its own time.
  const [more, setMore] = useState<{
    key: number;
    open: boolean;
    kind: MoreDialog;
    passport: PassportBrief;
  } | null>(null);
  const closeMore = () =>
    setMore((current) => current && { ...current, open: false });
  const [historyOpen, setHistoryOpen] = useState(false);
  const t = useMessages();
  const words = t.editor.header;

  return (
    <Box
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2.5 }}
    >
      {blocked && (
        <Link
          href="#ready"
          underline="hover"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 1.5,
            minHeight: 44,
            fontSize: 13,
            fontWeight: 600,
            color: 'error.main',
          }}
        >
          <ErrorOutlineOutlined aria-hidden sx={{ fontSize: 16 }} />
          {t.catalogue.readiness.thingsNeeded(readiness.missing)}
        </Link>
      )}
      {product.passport && (
        <Button
          variant="outlined"
          color="inherit"
          startIcon={<HistoryOutlined />}
          onClick={() => setHistoryOpen(true)}
        >
          {words.versionHistory}
        </Button>
      )}
      {live && (
        <PdfButton
          publicId={live.publicId}
          icon={<DescriptionOutlined />}
          sx={{ fontWeight: 600 }}
        >
          {words.exportPdf}
        </PdfButton>
      )}
      {live ? (
        <Button
          variant="outlined"
          color="inherit"
          href={live.url}
          target="_blank"
          rel="noopener"
          startIcon={<OpenInNewOutlined />}
        >
          {words.openPassport}
        </Button>
      ) : (
        <Tooltip
          title={
            product.passport ? words.passportWithdrawn : words.afterFirstPublish
          }
        >
          <span>
            <Button
              variant="outlined"
              color="inherit"
              disabled
              startIcon={<OpenInNewOutlined />}
            >
              {words.openPassport}
            </Button>
          </span>
        </Tooltip>
      )}
      <Button
        onClick={() =>
          setDialog((current) => ({
            key: (current?.key ?? 0) + 1,
            open: true,
            step: blocked ? 'blocked' : 'confirm',
          }))
        }
      >
        {words.publishVersion(nextVersion)}
      </Button>
      {isAdmin && live && (
        <MoreActions
          onChoose={(kind) =>
            kind === 'history'
              ? setHistoryOpen(true)
              : setMore((current) => ({
                  key: (current?.key ?? 0) + 1,
                  open: true,
                  kind,
                  passport: live,
                }))
          }
        />
      )}
      {product.passport && (
        <VersionHistoryDrawer
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          product={product}
        />
      )}
      {more?.kind === 'unpublish' && (
        <UnpublishDialog
          key={`unpublish-${more.key}`}
          open={more.open}
          onClose={closeMore}
          product={product}
          passport={more.passport}
        />
      )}
      {more?.kind === 'delete' && (
        <DeleteProductDialog
          key={`delete-${more.key}`}
          open={more.open}
          onClose={closeMore}
          product={product}
          onDeleted={() => router.replace('/products')}
        />
      )}
      {dialog && (
        <PublishDialog
          key={`publish-${dialog.key}`}
          open={dialog.open}
          onClose={() =>
            setDialog((current) => current && { ...current, open: false })
          }
          product={product}
          readiness={readiness}
          step={dialog.step}
          onShowQr={(passport) => {
            setDialog((current) => current && { ...current, open: false });
            setQr((current) => ({
              key: (current?.key ?? 0) + 1,
              open: true,
              passport,
            }));
          }}
        />
      )}
      {qr && (
        <QrCodeDialog
          key={`qr-${qr.key}`}
          open={qr.open}
          onClose={() =>
            setQr((current) => current && { ...current, open: false })
          }
          product={{ ...product, passport: qr.passport }}
        />
      )}
    </Box>
  );
}

type MoreDialog = 'unpublish' | 'delete';

/** "…": Version history, Unpublish and Delete product, for administrators. */
function MoreActions({
  onChoose,
}: {
  onChoose: (kind: MoreDialog | 'history') => void;
}) {
  const t = useMessages();
  const menuId = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const choose = (kind: MoreDialog | 'history') => {
    setAnchor(null);
    onChoose(kind);
  };

  return (
    <>
      <Button
        variant="outlined"
        color="inherit"
        aria-label={t.editor.header.moreActions}
        aria-haspopup="menu"
        aria-expanded={anchor ? 'true' : 'false'}
        aria-controls={anchor ? menuId : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ minWidth: 44, width: 44, px: 0 }}
      >
        <MoreHorizOutlined />
      </Button>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: { sx: { width: 220, mt: 2 } },
          list: { 'aria-label': t.editor.header.moreActions },
        }}
      >
        <MenuItem onClick={() => choose('history')}>
          {t.editor.header.versionHistory}
        </MenuItem>
        <MenuItem
          onClick={() => choose('unpublish')}
          sx={{ color: 'error.main' }}
        >
          {t.editor.header.unpublish}
        </MenuItem>
        <MenuItem onClick={() => choose('delete')} sx={{ color: 'error.main' }}>
          {t.editor.deleteProduct}
        </MenuItem>
      </Menu>
    </>
  );
}
