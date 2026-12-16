'use client';

import Box from '@mui/material/Box';
import NextLink from 'next/link';
import { useMessages } from '@/i18n/I18nProvider';

/**
 * "Active · Deleted (2)": the administrators' way between the live products
 * and the deleted ones. Two links on the grey track of the segmented tabs;
 * the current one is marked for screen readers too.
 */
export function ProductListNav({
  current,
  deleted,
}: {
  current: 'active' | 'deleted';
  /** How many are deleted; unknown while it loads. */
  deleted: number | undefined;
}) {
  const words = useMessages().catalogue.nav;
  const links = [
    { key: 'active', href: '/products', label: words.active },
    {
      key: 'deleted',
      href: '/products/deleted',
      label:
        deleted === undefined ? words.deleted : words.deletedCount(deleted),
    },
  ] as const;
  return (
    <Box
      component="nav"
      aria-label={words.label}
      sx={{
        display: 'flex',
        gap: 1,
        p: 1,
        width: 'max-content',
        borderRadius: '10px',
        bgcolor: 'dpp.neutral',
      }}
    >
      {links.map((link) => {
        const selected = link.key === current;
        return (
          <Box
            key={link.key}
            component={NextLink}
            href={link.href}
            aria-current={selected ? 'page' : undefined}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              height: 36,
              px: 3.5,
              borderRadius: '8px',
              fontSize: 14,
              fontWeight: selected ? 600 : 500,
              color: selected ? 'text.primary' : 'dpp.textBody',
              bgcolor: selected ? 'background.paper' : 'transparent',
              textDecoration: 'none',
              '&:hover': selected ? undefined : { color: 'text.primary' },
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'text.primary',
                outlineOffset: 2,
              },
            }}
          >
            {link.label}
          </Box>
        );
      })}
    </Box>
  );
}
