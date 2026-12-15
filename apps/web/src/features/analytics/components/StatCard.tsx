import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

/** A headline figure: what it counts, the number, and a line of context. */
export function StatCard({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: ReactNode;
}) {
  return (
    <Card sx={{ p: 5, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography
        component="h2"
        sx={{ fontSize: 13, fontWeight: 500, color: 'text.secondary' }}
      >
        {label}
      </Typography>
      <Typography variant="kpi" sx={{ letterSpacing: '-0.02em' }}>
        {value}
      </Typography>
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
        {note}
      </Typography>
    </Card>
  );
}
