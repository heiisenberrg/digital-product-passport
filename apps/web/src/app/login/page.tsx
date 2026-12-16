import Box from '@mui/material/Box';
import type { Metadata } from 'next';
import { TabTitle } from '@/components/layout/TabTitle';
import { SignInForm } from '@/features/auth/components/SignInForm';
import { SignInHero } from '@/features/auth/components/SignInHero';

export const metadata: Metadata = { title: 'Sign in' };

/**
 * GET /login. Two columns side by side from 960px; below that the hero stacks
 * above the form. There is no sign-up and no self-service password reset.
 */
export default function SignInPage() {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'stretch',
        bgcolor: 'background.default',
      }}
    >
      <TabTitle />
      <SignInHero />
      <SignInForm />
    </Box>
  );
}
