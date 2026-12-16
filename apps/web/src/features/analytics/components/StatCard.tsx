import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import Typography from '@mui/material/Typography';
import type { ComponentType, ReactNode } from 'react';

/**
 * A headline figure: what it counts, the number, and a line of context. The
 * dashboard's have an icon beside the label.
 */
export function StatCard({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string;
  /** The number, or the dashboard's <CountUp>. */
  value: ReactNode;
  note: ReactNode;
  icon?: ComponentType<SvgIconProps>;
}) {
  return (
    <Card
      sx={{ p: 5, display: 'flex', flexDirection: 'column', gap: Icon ? 3 : 2 }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Typography
          component="h2"
          sx={{ fontSize: 13, fontWeight: 500, color: 'text.secondary' }}
        >
          {label}
        </Typography>
        {Icon && (
          <Box
            aria-hidden="true"
            sx={{
              width: 36,
              height: 36,
              flex: 'none',
              borderRadius: '8px',
              display: 'grid',
              placeItems: 'center',
              bgcolor: 'dpp.neutral',
              color: 'text.primary',
            }}
          >
            <Icon sx={{ fontSize: 20 }} />
          </Box>
        )}
      </Box>
      <Typography variant="kpi" sx={{ letterSpacing: '-0.02em' }}>
        {value}
      </Typography>
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
        {note}
      </Typography>
    </Card>
  );
}
