import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import type { ProbeResult, ServiceCheck } from '../health-probe';
import { ServiceChip } from './ServiceChip';

interface CheckCardProps {
  title: string;
  description: string;
  /** null while the check hasn't finished yet. */
  result: ProbeResult | null;
}

const PENDING: ServiceCheck = { state: 'not-checked', ms: null };

/** One check (from the server, or from the browser) as a table, a row per service. */
export function CheckCard({ title, description, result }: CheckCardProps) {
  const headingId = useId();
  const rows: [string, ServiceCheck][] = [
    ['API', result?.api ?? PENDING],
    ['Database', result?.database ?? PENDING],
    ['Cache', result?.cache ?? PENDING],
  ];

  return (
    <Card
      component="section"
      aria-labelledby={headingId}
      sx={{ overflow: 'hidden' }}
    >
      <Box
        sx={{
          px: 5,
          py: 4.5,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        <Typography id={headingId} variant="h3" component="h2">
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {description}
        </Typography>
      </Box>

      <Table
        aria-busy={result === null}
        sx={{
          '& th, & td': { px: 5 },
          '& thead th': { py: 2.5, borderTop: 1, borderColor: 'divider' },
          '& tbody th, & tbody td': { py: 3.5 },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell scope="col" sx={{ width: '50%' }}>
              Service
            </TableCell>
            <TableCell scope="col" sx={{ width: '25%' }}>
              Status
            </TableCell>
            <TableCell scope="col" align="right" sx={{ width: '25%' }}>
              Response time
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(([service, check]) => (
            <TableRow key={service}>
              <TableCell component="th" scope="row" sx={{ fontWeight: 500 }}>
                {service}
              </TableCell>
              <TableCell>
                <ServiceChip state={check.state} />
              </TableCell>
              <TableCell align="right">
                <Typography variant="mono">
                  {check.ms === null ? '—' : `${check.ms} ms`}
                </Typography>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {result?.message && (
        <Box
          role="alert"
          sx={{
            mx: 5,
            mb: 4.5,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 2.5,
            px: 3.5,
            py: 3,
            borderRadius: 2,
            bgcolor: 'dpp.errorTint',
            border: 1,
            borderColor: 'dpp.errorBorder',
            color: 'dpp.errorStrong',
          }}
        >
          <ErrorOutlineOutlined sx={{ fontSize: 16, mt: '2px' }} aria-hidden />
          <Typography variant="body1" component="p">
            {result.message}
          </Typography>
        </Box>
      )}
    </Card>
  );
}
