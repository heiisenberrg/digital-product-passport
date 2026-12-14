import LockOutlined from '@mui/icons-material/LockOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import NextLink from 'next/link';
import { EmptyState } from './EmptyState';

/** The 403 page: an editor opened a page for administrators by its URL. */
export function NotAllowed() {
  return (
    <Box sx={{ mt: 12 }}>
      <EmptyState
        icon={LockOutlined}
        headingLevel="h1"
        code="403"
        title="You don’t have access to this page"
        action={
          <Button component={NextLink} href="/dashboard" color="inverse">
            Back to Dashboard
          </Button>
        }
      >
        This page is for administrators. Ask an administrator if you need
        something changed.
      </EmptyState>
    </Box>
  );
}
