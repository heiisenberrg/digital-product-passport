import Box from '@mui/material/Box';
import SvgIcon from '@mui/material/SvgIcon';
import type { ReactNode } from 'react';
import type { components } from '@/lib/api/schema';
import { formatDay } from '@/lib/format/date';
import { PassportFooter, PassportHeader } from './PassportView';

type WithdrawnPassport =
  components['schemas']['WithdrawnPassportError']['passport'];

/** A passport whose product was deleted: who withdrew it, when, and its ID. */
export function PassportWithdrawn({
  passport,
}: {
  passport: WithdrawnPassport;
}) {
  const { organization } = passport;
  return (
    <GonePage
      organization={organization}
      year={Number(passport.withdrawnOn.slice(0, 4))}
      title="This passport is no longer available"
      text={`${organization.name} withdrew this product on ${formatDay(passport.withdrawnOn)}.`}
    >
      <Box
        sx={{
          p: '12px 16px',
          borderRadius: '10px',
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
          maxWidth: '100%',
        }}
      >
        <Box sx={{ fontSize: 12, color: 'text.secondary', mb: 1 }}>
          Passport ID
        </Box>
        <Box
          sx={{
            fontFamily:
              'var(--font-mono), "IBM Plex Mono", ui-monospace, monospace',
            fontSize: 14,
            wordBreak: 'break-all',
          }}
        >
          {passport.publicId}
        </Box>
      </Box>
    </GonePage>
  );
}

/** A link to a passport that never existed: no issuer to name. */
export function PassportNotFound() {
  return (
    <GonePage
      organization={null}
      year={null}
      title="We can’t find this passport"
      text="Check the link or scan the QR code again."
    />
  );
}

function GonePage({
  organization,
  year,
  title,
  text,
  children,
}: {
  organization: WithdrawnPassport['organization'] | null;
  year: number | null;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.default',
        color: 'text.primary',
      }}
    >
      <PassportHeader organization={organization} />
      <Box
        component="main"
        sx={{
          width: '100%',
          maxWidth: 640,
          mx: 'auto',
          p: { xs: '64px 24px', sm: '96px 24px' },
          boxSizing: 'border-box',
          minHeight: '50vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '18px',
          textAlign: 'center',
        }}
      >
        <Box
          sx={{
            width: 64,
            height: 64,
            borderRadius: '16px',
            bgcolor: 'dpp.neutral',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <GoneIcon />
        </Box>
        <Box
          component="h1"
          sx={{ m: 0, fontSize: 28, lineHeight: '36px', fontWeight: 600 }}
        >
          {title}
        </Box>
        <Box
          component="p"
          sx={{ m: 0, fontSize: 16, lineHeight: '26px', color: 'dpp.textBody' }}
        >
          {text}
        </Box>
        {children}
      </Box>
      <Box sx={{ flex: 1 }} />
      <PassportFooter organization={organization} year={year} />
    </Box>
  );
}

/** The design's crossed-out document. */
function GoneIcon() {
  return (
    <SvgIcon
      aria-hidden
      sx={{
        fontSize: 30,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.5,
        strokeLinecap: 'round',
      }}
    >
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M9 9l6 6M15 9l-6 6" />
    </SvgIcon>
  );
}
