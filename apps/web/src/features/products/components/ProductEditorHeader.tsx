'use client';

import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import Box from '@mui/material/Box';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { StatusPill } from '@/components/feedback/StatusPill';
import type { Product } from '../api';

/**
 * The editor's sections, one URL each. A section joins this list in the
 * branch that builds it (Materials, Sustainability, …), so no tab ever
 * leads to a page that doesn't exist yet.
 */
const SECTIONS = [
  { key: 'general', label: 'General information', path: '/edit' },
  { key: 'materials', label: 'Materials', path: '/materials' },
  { key: 'sustainability', label: 'Sustainability', path: '/sustainability' },
  { key: 'certifications', label: 'Certifications', path: '/certifications' },
  { key: 'documents', label: 'Documents', path: '/documents' },
  { key: 'images', label: 'Images', path: '/images' },
] as const;
export type EditorSection = (typeof SECTIONS)[number]['key'];

type ProductEditorHeaderProps =
  { mode: 'new' } | { mode: 'edit'; product: Product; section: EditorSection };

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
                {props.product.status === 'PUBLISHED' ? (
                  <StatusPill tone="neutral">Published</StatusPill>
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
        {props.mode === 'edit' && props.product.status === 'DRAFT' && (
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
