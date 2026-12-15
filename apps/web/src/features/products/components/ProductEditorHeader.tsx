'use client';

import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import Box from '@mui/material/Box';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { useState } from 'react';
import { StatusPill } from '@/components/feedback/StatusPill';
import type { PassportBrief, Product, PublishReadiness } from '../api';
import { thingsNeeded } from '../readiness';
import { type EditorSection, SECTIONS } from '../sections';
import { PublishDialog, type PublishStep } from './PublishDialog';
import { QrCodeDialog } from './QrCodeDialog';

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
  const title = props.mode === 'new' ? 'New product' : props.product.name;
  const locked = props.mode === 'new' && SECTIONS.length > 1;

  return (
    <Stack sx={{ gap: 4 }}>
      <Breadcrumbs aria-label="Breadcrumb" sx={{ fontSize: 13 }}>
        <Link
          component={NextLink}
          href="/products"
          underline="hover"
          sx={{ color: 'text.primary', fontWeight: 500 }}
        >
          Products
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
              <span>
                Fill in the required fields and create the product. You can
                publish later.
              </span>
            ) : (
              <>
                {props.product.passport ? (
                  <StatusPill tone="neutral">
                    Published · v{props.product.passport.version}
                  </StatusPill>
                ) : (
                  <>
                    <StatusPill tone="draft">Draft</StatusPill>
                    <span>Never published</span>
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
        aria-label="Editor sections"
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
                title="Create the product first"
                sx={{ ...TAB, color: 'text.disabled', cursor: 'not-allowed' }}
              >
                {section.label}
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
              {section.label}
            </Box>
          );
        })}
      </Box>
      {locked && (
        <Typography sx={{ mt: -2, fontSize: 13, color: 'text.secondary' }}>
          Create the product first to unlock the other tabs.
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
 * "3 things needed to publish" (when it can't be yet), Open passport, and
 * Publish v{next}, which always names the version it will create. Publish
 * stays enabled while something is missing: it opens the list of what is.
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
          {thingsNeeded(readiness.missing)}
        </Link>
      )}
      {product.passport ? (
        <Button
          variant="outlined"
          color="inherit"
          href={product.passport.url}
          target="_blank"
          rel="noopener"
          startIcon={<OpenInNewOutlined />}
        >
          Open passport
        </Button>
      ) : (
        <Tooltip title="Available after the first publish">
          <span>
            <Button
              variant="outlined"
              color="inherit"
              disabled
              startIcon={<OpenInNewOutlined />}
            >
              Open passport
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
        Publish v{nextVersion}
      </Button>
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
