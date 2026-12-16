import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Fragment } from 'react';
import { ChangeMark } from '@/components/feedback/ChangeMark';
import type { AuditChange } from '../api';

const MONO = 'var(--font-mono), monospace';

/**
 * An entry's changed fields, each "before → after" (removed struck through in
 * red, added in blue), then its reference: the request id to quote when
 * asking about it, as in the server log.
 */
export function ChangeList({
  changes,
  requestId,
  heading = false,
}: {
  changes: AuditChange[];
  requestId: string | null;
  /** "Changed fields" above the list, as the audit log shows it. */
  heading?: boolean;
}) {
  return (
    <Stack sx={{ gap: 2.5 }}>
      {heading && changes.length > 0 && (
        <Typography
          sx={{ fontSize: 12, fontWeight: 600, color: 'text.secondary' }}
        >
          Changed fields
        </Typography>
      )}
      {changes.length > 0 ? (
        <Box
          component="dl"
          sx={{
            m: 0,
            display: 'grid',
            gridTemplateColumns: 'minmax(120px, auto) 1fr',
            gap: '6px 16px',
            fontSize: 13,
            lineHeight: '20px',
          }}
        >
          {changes.map((change, index) => (
            <Fragment key={`${index}-${change.field}`}>
              <Box
                component="dt"
                sx={{
                  fontFamily: MONO,
                  color: 'text.secondary',
                  overflowWrap: 'anywhere',
                }}
              >
                {change.field}
              </Box>
              <Box component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                <Values change={change} />
              </Box>
            </Fragment>
          ))}
        </Box>
      ) : (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          No fields to show: the action says it all.
        </Typography>
      )}
      {requestId && (
        <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
          Reference{' '}
          <Box component="span" sx={{ fontFamily: MONO, fontSize: 12 }}>
            {requestId}
          </Box>
        </Typography>
      )}
    </Stack>
  );
}

function Values({ change }: { change: AuditChange }) {
  const { before, after } = change;
  if (before === null) {
    return <ChangeMark change="added">{after}</ChangeMark>;
  }
  return (
    <>
      <ChangeMark change="removed">{before}</ChangeMark> →{' '}
      {after === null ? (
        <Box component="span" sx={{ color: 'text.secondary' }}>
          removed
        </Box>
      ) : (
        <ChangeMark change="added">{after}</ChangeMark>
      )}
    </>
  );
}
