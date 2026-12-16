import CancelOutlined from '@mui/icons-material/CancelOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { type ReactNode, useId } from 'react';
import { useLocale, useMessages } from '@/i18n/I18nProvider';
import type { PublishReadiness } from '../api';
import { optionalRows, requiredRows } from '../readiness';
import { sectionHref } from '../sections';

/**
 * The rail's "Ready to publish" card (id "ready", which the header's
 * "3 things needed to publish" link scrolls to): each requirement, ticked or
 * crossed, with a link to the tab that fixes it, then the optional parts.
 */
export function ReadyToPublishCard({
  productId,
  readiness,
}: {
  productId: string;
  readiness: PublishReadiness | undefined;
}) {
  const t = useMessages();
  const locale = useLocale();
  const words = t.publishing.readyCard;
  const titleId = useId();
  return (
    <Card
      component="section"
      id="ready"
      aria-labelledby={titleId}
      sx={{
        p: 5,
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        scrollMarginTop: '24px',
      }}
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
          {words.title}
        </Typography>
        {readiness && (
          <Typography
            sx={{
              fontSize: 13,
              fontWeight: 600,
              color: readiness.ready ? 'text.primary' : 'error.main',
            }}
          >
            {readiness.ready ? words.ready : words.needed(readiness.missing)}
          </Typography>
        )}
      </Box>

      {readiness ? (
        <>
          <RowList>
            {requiredRows(readiness, locale).map((row) => (
              <Row
                key={row.label}
                href={sectionHref(productId, row.section)}
                icon={
                  row.ok ? (
                    <CheckCircleOutlined
                      titleAccess={words.done}
                      sx={{ ...ICON, color: 'text.primary' }}
                    />
                  ) : (
                    <CancelOutlined
                      titleAccess={words.missing}
                      sx={{ ...ICON, color: 'error.main' }}
                    />
                  )
                }
                label={row.label}
                note={row.note}
                noteSx={
                  row.ok
                    ? { color: 'text.secondary' }
                    : { color: 'error.main', fontWeight: 600 }
                }
              />
            ))}
          </RowList>
          <Typography
            component="h3"
            sx={{
              mt: 1.5,
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'text.secondary',
            }}
          >
            {words.optional}
          </Typography>
          <RowList>
            {optionalRows(readiness, locale).map((row) => (
              <Row
                key={row.label}
                href={sectionHref(productId, row.section)}
                icon={
                  row.warn ? (
                    <ErrorOutlineOutlined
                      titleAccess={words.needsALook}
                      sx={{ ...ICON, color: 'dpp.warnIcon' }}
                    />
                  ) : (
                    <Box
                      aria-hidden
                      sx={{
                        width: 15,
                        height: 15,
                        mx: '1.5px',
                        flex: 'none',
                        borderRadius: '50%',
                        border: '1.5px dashed',
                        borderColor: 'dpp.inputBorder',
                      }}
                    />
                  )
                }
                label={row.label}
                note={row.note}
                noteSx={
                  row.warn
                    ? { color: 'dpp.draftText', fontWeight: 600 }
                    : { color: 'text.secondary' }
                }
              />
            ))}
          </RowList>
        </>
      ) : (
        <Box
          role="status"
          aria-label={words.checking}
          sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}
        >
          {[0, 1, 2, 3, 4].map((row) => (
            <Skeleton key={row} variant="rounded" height={16} />
          ))}
        </Box>
      )}
    </Card>
  );
}

const ICON = { fontSize: 18, flex: 'none' } as const;

function RowList({ children }: { children: ReactNode }) {
  return (
    <Box
      component="ul"
      sx={{
        m: 0,
        p: 0,
        listStyle: 'none',
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        fontSize: 13,
      }}
    >
      {children}
    </Box>
  );
}

function Row({
  href,
  icon,
  label,
  note,
  noteSx,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  note: string;
  noteSx: object;
}) {
  return (
    <li>
      <Box
        component={NextLink}
        href={href}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2.5,
          minHeight: 36,
          color: 'text.primary',
          textDecoration: 'none',
          '&:hover .label': { textDecoration: 'underline' },
        }}
      >
        {icon}
        <Box component="span" className="label" sx={{ flex: 1 }}>
          {label}
        </Box>
        {note && (
          <Box
            component="span"
            sx={{ fontSize: 12, whiteSpace: 'nowrap', ...noteSx }}
          >
            {note}
          </Box>
        )}
      </Box>
    </li>
  );
}
