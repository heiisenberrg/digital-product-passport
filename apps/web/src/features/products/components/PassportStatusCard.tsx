import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import type { Product } from '../api';

/**
 * The rail's "Product passport" card, before a first publish: a placeholder
 * where the QR code will be, and what publishing will create. The published
 * and withdrawn states arrive with the publish branch.
 */
export function PassportStatusCard({ product }: { product?: Product }) {
  const titleId = useId();
  return (
    <Card
      component="section"
      aria-labelledby={titleId}
      sx={{ p: 5, display: 'flex', flexDirection: 'column', gap: 3.5 }}
    >
      <Typography
        id={titleId}
        component="h2"
        sx={{ fontSize: 15, fontWeight: 600, lineHeight: '22px' }}
      >
        Product passport
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <Box
          sx={{
            width: 104,
            height: 104,
            flex: 'none',
            p: 2,
            border: '1px dashed',
            borderColor: 'dpp.inputBorder',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            fontSize: 11,
            lineHeight: '15px',
            color: 'text.secondary',
          }}
        >
          QR code
          <br />
          Created on first publish
        </Box>
        {/* Label over value: beside the 104px placeholder, a 300px rail leaves
            too little room for the design's two columns. */}
        <Box
          component="dl"
          sx={{
            m: 0,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 2.5,
            fontSize: 13,
            '& dt': { fontSize: 12, color: 'text.secondary' },
            '& dd': { m: 0, mt: '2px' },
          }}
        >
          <div>
            <dt>Status</dt>
            <dd>{product ? 'Draft · never published' : 'Not created yet'}</dd>
          </div>
          <div>
            <dt>Passport ID</dt>
            <dd>Created on first publish</dd>
          </div>
        </Box>
      </Box>
    </Card>
  );
}
