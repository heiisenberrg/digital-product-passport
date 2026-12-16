'use client';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { type ReactNode, useMemo, useState } from 'react';
import {
  fileSrc,
  type PassportBrief,
  type Product,
  type PublicPassport,
  usePassportPreview,
  useProduct,
  useReadiness,
} from '@/features/products/api';
import {
  LoadError,
  ProductNotFound,
} from '@/features/products/components/ProductEditor';
import {
  PublishDialog,
  type PublishStep,
} from '@/features/products/components/PublishDialog';
import { QrCodeDialog } from '@/features/products/components/QrCodeDialog';
import { formatDateTime, formatSavedAt } from '@/lib/format/date';
import { formatNumber } from '@/lib/format/number';
import {
  type PassportVersionSummary,
  useVersion,
  useVersionHistory,
} from '../api';
import {
  diffPassports,
  type ImageRef,
  type ItemChange,
  orderedSections,
  type PassportDiff,
  type Piece,
  SECTION_NAMES,
  type SectionKey,
  type ValueChange,
} from '../diff';
import {
  isMissing,
  parseVersion,
  PastVersionSkeleton,
  VersionBreadcrumb,
  VersionNotFound,
} from './PastVersionView';
import { VersionHistoryDrawer } from './VersionHistoryDrawer';

/**
 * /products/{id}/compare?from=2&to=3: what changed between two versions.
 * Without `to`, the saved changes against the live version (or `from`): what
 * the next publish would make public.
 */
export function CompareView() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const product = useProduct(id);

  if (product.isPending) return <PastVersionSkeleton />;
  if (product.isError) {
    return isMissing(product.error) ? (
      <ProductNotFound />
    ) : (
      <LoadError onRetry={() => void product.refetch()} />
    );
  }
  const latest = product.data.passport?.version ?? null;
  const fromText = searchParams.get('from');
  const from = fromText === null ? latest : parseVersion(fromText);
  const toText = searchParams.get('to');
  const to = toText === null ? 'saved' : parseVersion(toText);
  if (from === null || to === null) {
    return <VersionNotFound product={product.data} />;
  }
  return <Comparison product={product.data} from={from} to={to} />;
}

function Comparison({
  product,
  from,
  to,
}: {
  product: Product;
  from: number;
  to: number | 'saved';
}) {
  const saved = to === 'saved';
  const history = useVersionHistory(product);
  // A publish from this page changes the product, and so these keys: the
  // page, and the publish dialog's success step, stay while they reload.
  const before = useVersion(product, from, { keepPrevious: true });
  const afterVersion = useVersion(product, saved ? null : to, {
    keepPrevious: true,
  });
  const preview = usePassportPreview(product, { enabled: saved });
  const after = saved ? preview : afterVersion;
  const afterContent: PublicPassport | undefined = saved
    ? preview.data
    : afterVersion.data?.passport;

  const diff = useMemo(
    () =>
      before.data && afterContent
        ? diffPassports(before.data.passport, afterContent)
        : null,
    [before.data, afterContent],
  );

  if (before.isError || after.isError || history.isError) {
    const error = before.error ?? after.error ?? history.error;
    return isMissing(error) ? (
      <VersionNotFound product={product} />
    ) : (
      <LoadError
        onRetry={() => {
          void before.refetch();
          void after.refetch();
          void history.refetch();
        }}
      />
    );
  }
  if (!diff || !history.data) return <PastVersionSkeleton />;

  const summaryOf = (version: number) =>
    history.data.versions.find((row) => row.version === version);
  const fromSummary = summaryOf(from);
  const toSummary = saved ? undefined : summaryOf(to);
  const pending = history.data.pendingChanges;
  const sections = orderedSections(diff);
  const anyChange = sections.some((section) => section.changed);

  const title = saved
    ? `${fromSummary?.live ? `Live (v${from})` : `v${from}`} → saved changes`
    : `Compare v${from} → v${to}`;
  const afterLabel = saved ? 'saved' : `v${to}`;

  return (
    <Stack sx={{ gap: 4 }}>
      <VersionBreadcrumb product={product} current="Compare" />
      <Box
        component="header"
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 4,
        }}
      >
        <Stack sx={{ gap: 1.5, minWidth: 0 }}>
          <Typography variant="h1">{title}</Typography>
          <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
            {describe(fromSummary, from)} →{' '}
            {saved
              ? pending
                ? `saved ${formatSavedAt(new Date(pending.savedAt))} by ${pending.savedBy} · not yet published`
                : 'saved changes · nothing new to publish'
              : describe(toSummary, to)}
          </Typography>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 3,
              fontSize: 13,
              alignItems: 'center',
            }}
          >
            <Box component="span" sx={{ ...MARKS.removed, ...MARK_SHAPE }}>
              Removed
            </Box>
            <Box component="span" sx={{ ...MARKS.added, ...MARK_SHAPE }}>
              Added
            </Box>
            <Box component="span" sx={{ color: 'text.secondary' }}>
              Only changed sections are expanded.
            </Box>
          </Box>
        </Stack>
        {saved ? (
          <PendingActions product={product} />
        ) : (
          <HistoryButton product={product} />
        )}
      </Box>

      {!anyChange && (
        <Alert severity="info">
          {saved
            ? `The saved data is what version ${from} shows: nothing new to publish.`
            : `Versions ${from} and ${to} show the same content.`}
        </Alert>
      )}
      {sections.map(({ key, changed }) =>
        changed ? (
          <Card
            key={key}
            component="section"
            aria-labelledby={`section-${key}`}
            sx={{
              px: 6,
              py: 5,
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
            }}
          >
            <Typography
              id={`section-${key}`}
              component="h2"
              sx={{ fontSize: 16, fontWeight: 600 }}
            >
              {SECTION_NAMES[key]}
            </Typography>
            <SectionChanges
              diff={diff}
              section={key}
              beforeLabel={`v${from}`}
              afterLabel={afterLabel}
            />
          </Card>
        ) : (
          <Card
            key={key}
            component="section"
            aria-labelledby={`section-${key}`}
            sx={{
              px: 5,
              py: 3.5,
              display: 'flex',
              justifyContent: 'space-between',
              gap: 3,
              fontSize: 14,
            }}
          >
            <Typography
              id={`section-${key}`}
              component="h2"
              sx={{ fontSize: 14, fontWeight: 600 }}
            >
              {SECTION_NAMES[key]}
            </Typography>
            <Box component="span" sx={{ color: 'text.secondary' }}>
              No changes
            </Box>
          </Card>
        ),
      )}
    </Stack>
  );
}

/** "v2 · 19 Nov 2026, 14:20 · Elena Rossi", with "(live)" after the live one's number. */
function describe(
  summary: PassportVersionSummary | undefined,
  version: number,
): string {
  if (!summary) return `v${version}`;
  const when = formatDateTime(new Date(summary.publishedAt));
  return `v${version}${summary.live ? ' (live)' : ''} · ${when} · ${summary.publishedBy}`;
}

function HistoryButton({ product }: { product: Product }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outlined" color="inherit" onClick={() => setOpen(true)}>
        Version history
      </Button>
      <VersionHistoryDrawer
        open={open}
        onClose={() => setOpen(false)}
        product={product}
      />
    </>
  );
}

/** Back to editor, and Publish v{next}: the editor's publish, from here. */
function PendingActions({ product }: { product: Product }) {
  const readiness = useReadiness(product);
  const [dialog, setDialog] = useState<{
    key: number;
    open: boolean;
    step: PublishStep;
  } | null>(null);
  const [qr, setQr] = useState<{
    key: number;
    open: boolean;
    passport: PassportBrief;
  } | null>(null);
  const blocked = readiness.data !== undefined && !readiness.data.ready;
  const nextVersion = (product.passport?.version ?? 0) + 1;

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2.5 }}>
      <Button
        component={NextLink}
        href={`/products/${product.id}/edit`}
        variant="outlined"
        color="inherit"
      >
        Back to editor
      </Button>
      <Button
        onClick={() =>
          setDialog((current) => ({
            key: (current?.key ?? 0) + 1,
            open: true,
            step: blocked ? 'blocked' : 'confirm',
          }))
        }
      >
        Publish v{nextVersion}
      </Button>
      {dialog && (
        <PublishDialog
          key={`publish-${dialog.key}`}
          open={dialog.open}
          onClose={() =>
            setDialog((current) => current && { ...current, open: false })
          }
          product={product}
          readiness={readiness.data}
          step={dialog.step}
          onShowQr={(passport) => {
            setDialog((current) => current && { ...current, open: false });
            setQr((current) => ({
              key: (current?.key ?? 0) + 1,
              open: true,
              passport,
            }));
          }}
        />
      )}
      {qr && (
        <QrCodeDialog
          key={`qr-${qr.key}`}
          open={qr.open}
          onClose={() =>
            setQr((current) => current && { ...current, open: false })
          }
          product={{ ...product, passport: qr.passport }}
        />
      )}
    </Box>
  );
}

function SectionChanges({
  diff,
  section,
  beforeLabel,
  afterLabel,
}: {
  diff: PassportDiff;
  section: SectionKey;
  beforeLabel: string;
  afterLabel: string;
}) {
  switch (section) {
    case 'general':
      return (
        <>
          {diff.general.fields.length > 0 && (
            <ValueList changes={diff.general.fields} />
          )}
          {diff.general.description && (
            <Stack sx={{ gap: 2 }}>
              <Typography sx={HINT}>Description</Typography>
              <Typography sx={{ fontSize: 15, lineHeight: '26px' }}>
                <Words pieces={diff.general.description} />
              </Typography>
            </Stack>
          )}
        </>
      );
    case 'materials': {
      const { before, after } = diff.materials.totals;
      return (
        <>
          <ItemList items={diff.materials.items} />
          <Typography sx={HINT}>
            {before === after
              ? `Both versions total ${formatNumber(before)}%.`
              : `The total went from ${formatNumber(before)}% to ${formatNumber(after)}%.`}
          </Typography>
        </>
      );
    }
    case 'certifications':
      return <ItemList items={diff.certifications} />;
    case 'documents':
      return <ItemList items={diff.documents} />;
    case 'images':
      return (
        <Images
          images={diff.images}
          beforeLabel={beforeLabel}
          afterLabel={afterLabel}
        />
      );
    case 'sustainability':
      return <ValueList changes={diff.sustainability} />;
    case 'organization':
      return (
        <>
          <Typography sx={HINT}>
            The organization’s profile, as each version froze it.
          </Typography>
          <ValueList changes={diff.organization} />
        </>
      );
  }
}

const HINT = { fontSize: 12, lineHeight: '18px', color: 'text.secondary' };

const LIST = {
  m: 0,
  p: 0,
  listStyle: 'none',
  '& > li': {
    py: 2.5,
    borderBottom: 1,
    borderColor: 'dpp.separator',
    fontSize: 14,
  },
  '& > li:last-of-type': { borderBottom: 0 },
} as const;

function ValueList({ changes }: { changes: ValueChange[] }) {
  return (
    <Box component="ul" sx={LIST}>
      {changes.map((change) => (
        <li key={change.label}>
          {change.label}{' '}
          <BeforeAfter before={change.before} after={change.after} />
        </li>
      ))}
    </Box>
  );
}

function ItemList({ items }: { items: ItemChange[] }) {
  return (
    <Box component="ul" sx={LIST}>
      {items.map((item) => (
        <li key={`${item.kind}-${item.name}`}>
          {item.kind === 'changed' ? (
            <>
              {item.name}
              {item.changes.map((change) => (
                <Box component="span" key={change.label}>
                  {change.label ? ` · ${change.label} ` : ' '}
                  <BeforeAfter before={change.before} after={change.after} />
                </Box>
              ))}
            </>
          ) : (
            <>
              <Mark change={item.kind}>
                {item.name} {item.kind}
              </Mark>{' '}
              · {item.detail}
            </>
          )}
        </li>
      ))}
    </Box>
  );
}

/** "old → new"; a side that wasn't set says so. */
function BeforeAfter({
  before,
  after,
}: {
  before: string | null;
  after: string | null;
}) {
  return (
    <>
      {before === null ? <NotSet /> : <Mark change="removed">{before}</Mark>} →{' '}
      {after === null ? <NotSet /> : <Mark change="added">{after}</Mark>}
    </>
  );
}

function NotSet() {
  return (
    <Box component="span" sx={{ color: 'text.secondary' }}>
      not set
    </Box>
  );
}

/** A word diff: kept text plain, changes marked. Pieces never move, so their place is their key. */
function Words({ pieces }: { pieces: Piece[] }) {
  return pieces.map((piece, place) =>
    piece.change === 'same' ? (
      <span key={place}>{piece.text}</span>
    ) : (
      <Mark key={place} change={piece.change}>
        {piece.text}
      </Mark>
    ),
  );
}

function Images({
  images,
  beforeLabel,
  afterLabel,
}: {
  images: PassportDiff['images'];
  beforeLabel: string;
  afterLabel: string;
}) {
  const { cover, gallery } = images;
  const count = (n: number) =>
    n === 1 ? 'Gallery image' : `${n} gallery images`;
  return (
    <>
      {cover?.kind === 'altText' && (
        <Typography sx={{ fontSize: 14 }}>
          Cover image description{' '}
          <BeforeAfter before={cover.before} after={cover.after} />
        </Typography>
      )}
      {cover && cover.kind !== 'altText' && (
        <Stack sx={{ gap: 2 }}>
          <Typography sx={HINT}>Cover image {cover.kind}</Typography>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 4,
              alignItems: 'center',
            }}
          >
            {cover.before && (
              <Thumb
                image={cover.before}
                caption={`Before · ${beforeLabel}`}
                change="removed"
              />
            )}
            {cover.before && cover.after && (
              <Box
                component="span"
                aria-hidden
                sx={{ fontSize: 20, color: 'text.secondary' }}
              >
                →
              </Box>
            )}
            {cover.after && (
              <Thumb
                image={cover.after}
                caption={`After · ${afterLabel}`}
                change="added"
              />
            )}
          </Box>
        </Stack>
      )}
      {gallery.added.length > 0 && (
        <ThumbRow
          title={`${count(gallery.added.length)} added`}
          images={gallery.added}
          change="added"
        />
      )}
      {gallery.removed.length > 0 && (
        <ThumbRow
          title={`${count(gallery.removed.length)} removed`}
          images={gallery.removed}
          change="removed"
        />
      )}
      {gallery.reordered && (
        <Typography sx={{ fontSize: 14 }}>Gallery order changed</Typography>
      )}
    </>
  );
}

function ThumbRow({
  title,
  images,
  change,
}: {
  title: string;
  images: ImageRef[];
  change: 'added' | 'removed';
}) {
  return (
    <Stack sx={{ gap: 2 }}>
      <Typography sx={HINT}>{title}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
        {images.map((image) => (
          <Thumb key={image.url} image={image} change={change} small />
        ))}
      </Box>
    </Stack>
  );
}

function Thumb({
  image,
  caption,
  change,
  small = false,
}: {
  image: ImageRef;
  caption?: string;
  change: 'added' | 'removed';
  small?: boolean;
}) {
  return (
    <Box
      component="figure"
      sx={{ m: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}
    >
      <Box
        component="img"
        src={fileSrc(image.url)}
        alt={image.altText ?? ''}
        sx={{
          width: small ? 120 : 200,
          maxWidth: '100%',
          aspectRatio: '4 / 3',
          objectFit: 'cover',
          borderRadius: '8px',
          bgcolor: 'dpp.neutral',
          border: 2,
          borderColor: change === 'added' ? 'dpp.blueTint' : 'dpp.errorBorder',
        }}
      />
      {caption && (
        <Box component="figcaption" sx={HINT}>
          {caption}
        </Box>
      )}
    </Box>
  );
}

const MARK_SHAPE = { borderRadius: '3px', px: 0.5 } as const;

const MARKS = {
  added: { bgcolor: 'dpp.blueTint', color: 'dpp.blueTintText' },
  removed: { bgcolor: 'dpp.errorTint', color: 'dpp.errorStrong' },
} as const;

/** Off screen: what a screen reader says before a marked change. */
const SPOKEN = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const;

/**
 * Added text (blue) or removed text (red, struck through), as <ins> and
 * <del>, each announced as such: colour alone doesn't say which is which.
 */
function Mark({
  change,
  children,
}: {
  change: 'added' | 'removed';
  children: ReactNode;
}) {
  return (
    <Box
      component={change === 'added' ? 'ins' : 'del'}
      sx={{
        ...MARKS[change],
        ...MARK_SHAPE,
        textDecoration: change === 'added' ? 'none' : 'line-through',
        '&::before': {
          content: change === 'added' ? '"added: "' : '"removed: "',
          ...SPOKEN,
        },
      }}
    >
      {children}
    </Box>
  );
}
