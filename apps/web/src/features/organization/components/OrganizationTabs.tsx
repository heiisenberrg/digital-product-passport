'use client';

import Box from '@mui/material/Box';
import NextLink from 'next/link';
import { useMessages } from '@/i18n/I18nProvider';

const TABS = [
  { key: 'profile', href: '/organization' },
  { key: 'audit-log', href: '/organization/audit-log' },
] as const;

/** The Organization page's two tabs, each its own address: Profile and Audit log. */
export function OrganizationTabs({
  current,
}: {
  current: (typeof TABS)[number]['key'];
}) {
  const t = useMessages();
  const labels = {
    profile: t.admin.organization.profile,
    'audit-log': t.common.auditLog,
  };
  return (
    <Box
      component="nav"
      aria-label={t.common.organization}
      sx={{
        display: 'flex',
        mt: -1,
        borderBottom: 1,
        borderColor: 'divider',
        overflowX: 'auto',
      }}
    >
      {TABS.map((tab) => {
        const selected = tab.key === current;
        return (
          <Box
            key={tab.key}
            component={NextLink}
            href={tab.href}
            aria-current={selected ? 'page' : undefined}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              minHeight: 44,
              px: 1,
              mr: 5,
              mb: '-1px',
              fontSize: 14,
              fontWeight: selected ? 600 : 500,
              whiteSpace: 'nowrap',
              textDecoration: 'none',
              color: selected ? 'text.primary' : 'dpp.textBody',
              borderBottom: '3px solid',
              borderBottomColor: selected ? 'text.primary' : 'transparent',
            }}
          >
            {labels[tab.key]}
          </Box>
        );
      })}
    </Box>
  );
}
