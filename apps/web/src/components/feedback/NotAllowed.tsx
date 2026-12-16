'use client';

import LockOutlined from '@mui/icons-material/LockOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import NextLink from 'next/link';
import { useMessages } from '@/i18n/I18nProvider';
import { EmptyState } from './EmptyState';

/** The 403 page: an editor opened a page for administrators by its URL. */
export function NotAllowed() {
  const t = useMessages();
  return (
    <Box sx={{ mt: 12 }}>
      <EmptyState
        icon={LockOutlined}
        headingLevel="h1"
        code="403"
        title={t.shell.notAllowed.title}
        action={
          <Button component={NextLink} href="/dashboard" color="inverse">
            {t.shell.notAllowed.back}
          </Button>
        }
      >
        {t.shell.notAllowed.body}
      </EmptyState>
    </Box>
  );
}
