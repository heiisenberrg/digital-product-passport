import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Link from '@mui/material/Link';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { type ComponentType, Fragment, type ReactNode, useId } from 'react';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import type { Dashboard } from '../api';

/** How many items a note names before "and 2 more". */
const NAMED = 3;

type Tone = 'error' | 'warning' | 'neutral';

const TONES: Record<
  Tone,
  { bg: string; title: string; body: string; icon: ComponentType<SvgIconProps> }
> = {
  error: {
    bg: 'dpp.errorTint',
    title: 'dpp.errorStrong',
    body: 'dpp.errorBody',
    icon: ErrorOutlineOutlined,
  },
  warning: {
    bg: 'dpp.warnBg',
    title: 'dpp.warnText',
    body: 'dpp.warnBody',
    icon: WarningAmberOutlined,
  },
  neutral: {
    bg: 'dpp.neutral',
    title: 'text.primary',
    body: 'text.secondary',
    icon: CheckCircleOutlined,
  },
};

/**
 * Expired certificates on products in the catalogue, and drafts that can't be
 * published for want of sustainability figures. Each names its products, linked
 * to the tab that fixes it.
 */
export function NeedsAttention({
  attention,
}: {
  attention: Dashboard['attention'];
}) {
  const titleId = useId();
  const words = useMessages().insights.dashboard;
  const fmt = useFormats();
  const {
    expiredCertifications: expired,
    draftsMissingSustainability: drafts,
  } = attention;

  return (
    <Card
      component="section"
      aria-labelledby={titleId}
      sx={{
        flex: '1 1 320px',
        minWidth: 0,
        py: 5,
        px: 6,
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
      }}
    >
      <Typography
        id={titleId}
        component="h2"
        sx={{ fontSize: 16, lineHeight: '24px', fontWeight: 600 }}
      >
        {words.needsAttention}
      </Typography>

      {expired.length > 0 && (
        <Note tone="error" title={words.certificatesExpired(expired.length)}>
          {named(expired).map((certification) => (
            <Box key={certification.id}>
              {words.certificationOn(certification.name)}{' '}
              <ProductLink
                href={`/products/${certification.product.id}/certifications`}
              >
                {certification.product.name}
              </ProductLink>{' '}
              {words.expiredOn(fmt.day(certification.expiryDate))}
            </Box>
          ))}
          <More count={expired.length} />
        </Note>
      )}

      {drafts.length > 0 && (
        <Note tone="warning" title={words.draftsMissing(drafts.length)}>
          {named(drafts).map((draft, index, shown) => (
            <Fragment key={draft.id}>
              <ProductLink href={`/products/${draft.id}/sustainability`}>
                {draft.name}
              </ProductLink>
              {index < shown.length - 1
                ? ', '
                : drafts.length > NAMED
                  ? ''
                  : '.'}
            </Fragment>
          ))}
          <More count={drafts.length} inline />
        </Note>
      )}

      {expired.length === 0 && drafts.length === 0 && (
        <Note tone="neutral" title={words.allClear}>
          {words.allClearBody}
        </Note>
      )}
    </Card>
  );
}

function named<T>(items: T[]): T[] {
  return items.slice(0, NAMED);
}

/** "and 2 more." after the items named, when there are more. */
function More({ count, inline = false }: { count: number; inline?: boolean }) {
  const words = useMessages().insights.dashboard;
  if (count <= NAMED) return null;
  const text = words.andMore(count - NAMED);
  return inline ? <> {text}</> : <Box>{text}</Box>;
}

function Note({
  tone,
  title,
  children,
}: {
  tone: Tone;
  title: string;
  children: ReactNode;
}) {
  const { bg, title: titleColor, body, icon: Icon } = TONES[tone];
  return (
    <Box
      sx={{ display: 'flex', gap: 3, p: 3, borderRadius: '8px', bgcolor: bg }}
    >
      <Icon
        aria-hidden="true"
        sx={{ fontSize: 20, color: titleColor, flex: 'none', mt: '1px' }}
      />
      <Box sx={{ fontSize: 14, lineHeight: '20px', minWidth: 0 }}>
        <Box component="strong" sx={{ fontWeight: 600, color: titleColor }}>
          {title}
        </Box>
        <Box sx={{ color: body }}>{children}</Box>
      </Box>
    </Box>
  );
}

function ProductLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link component={NextLink} href={href} color="inherit" underline="always">
      {children}
    </Link>
  );
}
