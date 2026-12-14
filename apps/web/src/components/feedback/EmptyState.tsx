import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import Typography from '@mui/material/Typography';
import { type ComponentType, type ReactNode, useId } from 'react';

interface EmptyStateProps {
  icon: ComponentType<SvgIconProps>;
  title: string;
  /** A page-level state (403, not found) is the page's h1; an empty list is an h2. */
  headingLevel?: 'h1' | 'h2';
  /** Small mono label above the title, e.g. "403". */
  code?: string;
  children?: ReactNode;
  action?: ReactNode;
}

/**
 * A card that says why there's nothing here and what to do next: empty lists,
 * "not allowed", "not found". Labelled by its title.
 */
export function EmptyState({
  icon: Icon,
  title,
  headingLevel = 'h2',
  code,
  children,
  action,
}: EmptyStateProps) {
  const titleId = useId();
  const pageLevel = headingLevel === 'h1';
  return (
    <Card
      component="section"
      aria-labelledby={titleId}
      sx={{
        px: 6,
        py: 14,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        textAlign: 'center',
      }}
    >
      <Box
        aria-hidden="true"
        sx={{
          width: 64,
          height: 64,
          borderRadius: '16px',
          display: 'grid',
          placeItems: 'center',
          bgcolor: 'dpp.neutral',
          color: 'text.primary',
        }}
      >
        <Icon sx={{ fontSize: 30 }} />
      </Box>
      {code && (
        <Typography
          variant="mono"
          sx={{ fontSize: 12, color: 'text.secondary' }}
        >
          {code}
        </Typography>
      )}
      <Typography
        id={titleId}
        variant="h2"
        component={headingLevel}
        sx={pageLevel ? { fontSize: 24, lineHeight: '32px' } : undefined}
      >
        {title}
      </Typography>
      {children && (
        <Typography
          variant="subtitle1"
          sx={{ color: 'text.secondary', maxWidth: 460 }}
        >
          {children}
        </Typography>
      )}
      {action}
    </Card>
  );
}
