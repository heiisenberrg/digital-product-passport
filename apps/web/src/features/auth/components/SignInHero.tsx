'use client';

import CheckOutlined from '@mui/icons-material/CheckOutlined';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { LogoMark } from '@/components/brand/LogoMark';
import { DURATION, KEYFRAMES, loop, play } from '@/components/motion/motion';
import { useMessages } from '@/i18n/I18nProvider';
import { sidebar } from '@/theme/tokens';

/**
 * Where the two halves stop fitting side by side (2 × 480px) and the hero sits
 * above the form. There it shrinks to the brand and headline, so the form is
 * on the first screen of a phone.
 */
export const STACKED = '@media (max-width: 959.95px)';
const HIDDEN_WHEN_STACKED = { [STACKED]: { display: 'none' } } as const;

/**
 * The left half of the sign-in page: what DPP Studio is, with a passport card.
 * Always dark in both themes, like the sidebar, so its colours are fixed rather
 * than tokens (the design's token-based text turned unreadable in dark mode).
 * Decorative: nothing in it can be clicked. A client component so its words
 * follow the language switch.
 */
export function SignInHero() {
  const words = useMessages().shell.hero;
  return (
    <Box
      component="section"
      aria-label={words.label}
      sx={{
        flex: '1 1 480px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 12,
        px: { xs: 6, sm: 16 },
        py: 12,
        [STACKED]: { gap: 5, py: 8 },
        color: sidebar.text,
        background: sidebar.bg,
        // The purple glow is a layer of its own, a fifth larger than the
        // panel so it can drift slowly without an edge showing. Its centre
        // and radius are the old ones (18% 88%, 55%) rescaled to that layer.
        position: 'relative',
        isolation: 'isolate',
        overflow: 'hidden',
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: '-10%',
          zIndex: -1,
          background:
            'radial-gradient(circle at 23% 82%, rgba(47, 50, 129, 0.9), rgba(47, 50, 129, 0) 49%)',
          ...loop(KEYFRAMES.drift, 16000),
        },
      }}
    >
      <Box
        sx={{ display: 'flex', alignItems: 'center', gap: 3, color: '#FFFFFF' }}
      >
        <LogoMark size={36} tile={sidebar.text} glyph={sidebar.bg} />
        <Typography component="span" sx={{ fontSize: 18, fontWeight: 700 }}>
          DPP Studio
        </Typography>
      </Box>

      <Box
        sx={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 520 }}
      >
        <Box sx={HIDDEN_WHEN_STACKED}>
          <PassportIllustration />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Typography
            component="h2"
            sx={{
              fontSize: 32,
              lineHeight: '40px',
              fontWeight: 600,
              letterSpacing: '-0.015em',
              color: '#FFFFFF',
              [STACKED]: { fontSize: 24, lineHeight: '32px' },
            }}
          >
            {words.headline.before}{' '}
            <Box
              component="span"
              sx={{
                bgcolor: '#2F3281',
                color: '#FFFFFF',
                px: 2.5,
                borderRadius: '8px',
              }}
            >
              {words.headline.highlight}
            </Box>{' '}
            {words.headline.after}
          </Typography>
          <Typography
            sx={{ fontSize: 16, lineHeight: '26px', ...HIDDEN_WHEN_STACKED }}
          >
            {words.text}
          </Typography>
        </Box>
      </Box>

      <Typography
        sx={{ fontSize: 13, color: sidebar.muted, ...HIDDEN_WHEN_STACKED }}
      >
        {words.footer}
      </Typography>
    </Box>
  );
}

/** Two stacked cards: a product's passport, verified, with its QR code. */
function PassportIllustration() {
  const words = useMessages().shell.hero;
  return (
    <Box
      aria-hidden="true"
      sx={{ position: 'relative', width: 340, maxWidth: '100%', height: 220 }}
    >
      <Box
        sx={{
          position: 'absolute',
          left: 40,
          top: 0,
          width: 280,
          maxWidth: 'calc(100% - 40px)',
          height: 200,
          borderRadius: '14px',
          bgcolor: '#333333',
          transform: 'rotate(-6deg)',
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          left: 0,
          top: 16,
          width: 300,
          maxWidth: '100%',
          height: 196,
          borderRadius: '14px',
          bgcolor: '#FFFFFF',
          color: '#090709',
          p: 4.5,
          display: 'flex',
          gap: 4,
          ...loop(KEYFRAMES.float, 8000),
        }}
      >
        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          <Box
            sx={{
              alignSelf: 'flex-start',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              px: 2,
              py: '3px',
              borderRadius: '999px',
              bgcolor: '#EBEBEB',
              fontSize: 11,
              fontWeight: 600,
            }}
          >
            <CheckOutlined sx={{ fontSize: 12 }} />
            {words.verified}
          </Box>
          <Typography sx={{ fontSize: 15, fontWeight: 600, lineHeight: 1.25 }}>
            Arctic Trail Shell Jacket
          </Typography>
          <Typography variant="mono" sx={{ fontSize: 11, color: '#555555' }}>
            NVK-JKT-2041
          </Typography>
          <Box
            sx={{
              mt: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 1.5,
            }}
          >
            <Box sx={{ height: 6, borderRadius: '3px', bgcolor: '#EFEFEF' }}>
              <Box
                sx={{
                  width: '76%',
                  height: '100%',
                  borderRadius: '3px',
                  bgcolor: '#A3A3A3',
                  transformOrigin: 'left',
                  ...play(KEYFRAMES.growX, DURATION.fill, 300),
                }}
              />
            </Box>
            <Typography sx={{ fontSize: 11, color: '#555555' }}>
              {words.recycled}
            </Typography>
          </Box>
        </Box>
        <Box sx={SCANNED}>
          <DecorativeQr />
        </Box>
      </Box>
    </Box>
  );
}

/**
 * The QR code, with a band of light sweeping down it every few seconds as if
 * a phone were reading it. The band's last 3% is the bright line.
 */
const SCANNED = {
  position: 'relative',
  display: 'flex',
  flex: 'none',
  alignSelf: 'flex-start',
  overflow: 'hidden',
  '&::after': {
    content: '""',
    position: 'absolute',
    inset: 0,
    background:
      'linear-gradient(to bottom, rgba(74, 79, 192, 0) 55%, rgba(74, 79, 192, 0.18) 97%, rgba(74, 79, 192, 0.9) 97%)',
    opacity: 0,
    ...loop(KEYFRAMES.scan, 6000),
  },
} as const;

/** Looks like a QR code (finder squares and a fixed pattern); encodes nothing. */
function DecorativeQr() {
  const size = 21;
  const finders = [
    [0, 0],
    [size - 7, 0],
    [0, size - 7],
  ];
  const inFinder = (x: number, y: number) =>
    finders.some(
      ([fx, fy]) => x >= fx - 1 && x <= fx + 7 && y >= fy - 1 && y <= fy + 7,
    );
  const modules: string[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!inFinder(x, y) && (x * 7 + y * 13 + x * y) % 5 < 2) {
        modules.push(`M${x} ${y}h1v1h-1z`);
      }
    }
  }
  return (
    <svg
      width={96}
      height={96}
      viewBox={`-1 -1 ${size + 2} ${size + 2}`}
      style={{ flex: 'none' }}
    >
      <rect x={-1} y={-1} width={size + 2} height={size + 2} fill="#FFFFFF" />
      {finders.map(([fx, fy]) => (
        <g key={`${fx}-${fy}`} fill="#090709">
          <path
            d={`M${fx} ${fy}h7v7h-7z M${fx + 1} ${fy + 1}v5h5v-5z`}
            fillRule="evenodd"
          />
          <rect x={fx + 2} y={fy + 2} width={3} height={3} />
        </g>
      ))}
      <path d={modules.join('')} fill="#090709" />
    </svg>
  );
}
