'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useId, useState } from 'react';
import type { Product } from '@/features/products/api';
import { useFormats, useLocale, useMessages } from '@/i18n/I18nProvider';
import { useProductHistory } from '../api';
import { historyPhrase } from '../describe';
import { ProductHistoryDrawer } from './ProductHistoryDrawer';

/**
 * The editor rail's "Audit trail": the product's two latest changes, and
 * "View all" for its whole History. Shares the drawer's request.
 */
export function AuditTrailCard({
  product,
}: {
  product: Pick<Product, 'id' | 'name' | 'updatedAt'>;
}) {
  const titleId = useId();
  const t = useMessages();
  const words = t.insights.audit;
  const fmt = useFormats();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const history = useProductHistory(product);
  const latest = history.data?.data.slice(0, 2) ?? [];

  return (
    <Card
      component="section"
      aria-labelledby={titleId}
      sx={{ p: 5, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: 2,
        }}
      >
        <Typography
          id={titleId}
          component="h2"
          sx={{ fontSize: 15, fontWeight: 600, lineHeight: '22px' }}
        >
          {words.auditTrail}
        </Typography>
        {history.data && history.data.data.length > 0 && (
          <Button
            variant="text"
            color="inherit"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            sx={{
              minWidth: 0,
              minHeight: 32,
              px: 1,
              mr: -1,
              fontSize: 13,
              fontWeight: 600,
              textDecoration: 'underline',
              textUnderlineOffset: '3px',
            }}
          >
            {t.insights.viewAll}
          </Button>
        )}
      </Box>

      {history.isPending ? (
        <Stack role="status" aria-label={words.loadingTrail} sx={{ gap: 3 }}>
          {[0, 1].map((row) => (
            <Stack key={row} sx={{ gap: 1 }}>
              <Skeleton variant="rounded" height={14} width="85%" />
              <Skeleton variant="rounded" height={12} width={110} />
            </Stack>
          ))}
        </Stack>
      ) : history.isError ? (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          {words.trailFailed}{' '}
          <Button
            variant="text"
            color="inherit"
            size="small"
            onClick={() => void history.refetch()}
            sx={{ minWidth: 0, p: 0, fontSize: 13, verticalAlign: 'baseline' }}
          >
            {t.common.retry}
          </Button>
        </Typography>
      ) : latest.length === 0 ? (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          {words.noneRecorded}
        </Typography>
      ) : (
        <Box
          component="ol"
          sx={{
            m: 0,
            p: 0,
            listStyle: 'none',
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          {latest.map((entry) => (
            <Box
              component="li"
              key={entry.id}
              sx={{ fontSize: 13, lineHeight: '18px' }}
            >
              <Box component="strong" sx={{ fontWeight: 600 }}>
                {entry.actor.name}
              </Box>{' '}
              {historyPhrase(entry, locale)}
              <Box
                component="time"
                dateTime={entry.at}
                sx={{ display: 'block', color: 'text.secondary', mt: 0.5 }}
              >
                {fmt.dateTimeIn(new Date(entry.at), history.data.timeZone)}
              </Box>
            </Box>
          ))}
        </Box>
      )}

      <ProductHistoryDrawer
        open={open}
        onClose={() => setOpen(false)}
        product={product}
      />
    </Card>
  );
}
