import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  /** Buttons on the right; the primary action goes last. */
  actions?: ReactNode;
}

/** The top of every back-office page: its h1, a line of context and its actions. */
export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <Box
      component="header"
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 4,
      }}
    >
      <Box
        sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}
      >
        <Typography
          variant="h1"
          sx={{
            fontSize: { xs: 24, md: 28 },
            lineHeight: { xs: '32px', md: '36px' },
          }}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography
            sx={{ fontSize: 14, lineHeight: '20px', color: 'text.secondary' }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 3,
          }}
        >
          {actions}
        </Box>
      )}
    </Box>
  );
}
