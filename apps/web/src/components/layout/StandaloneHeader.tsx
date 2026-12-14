import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { LogoMark } from '@/components/brand/LogoMark';

/**
 * The slim header of pages that live outside the signed-in app shell
 * (System status, error pages): logo and wordmark only, not a link.
 */
export function StandaloneHeader({ maxWidth = 760 }: { maxWidth?: number }) {
  return (
    <Box
      component="header"
      sx={{
        bgcolor: 'background.paper',
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Box
        sx={{
          maxWidth,
          mx: 'auto',
          px: 6,
          py: 3.5,
          display: 'flex',
          alignItems: 'center',
          gap: 2.5,
        }}
      >
        <LogoMark />
        <Typography
          component="span"
          sx={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.01em' }}
        >
          DPP Studio
        </Typography>
      </Box>
    </Box>
  );
}
