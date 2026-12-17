'use client';

import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import OutlinedInput from '@mui/material/OutlinedInput';
import Typography from '@mui/material/Typography';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useEffect, useState } from 'react';
import { useFocusAfterRender } from '@/components/a11y/useFocusAfterRender';
import { apiFieldError } from '@/components/feedback/ApiText';
import { describedBy, FormField } from '@/components/form/FormField';
import { LanguageSwitch } from '@/components/layout/LanguageSwitch';
import { useMessages } from '@/i18n/I18nProvider';
import { ApiError } from '@/lib/api/client';
import { useSignIn } from '../session';
import { FirstPasswordForm } from './FirstPasswordForm';
import { STACKED } from './SignInHero';

/** Sign-in inputs are taller than the back office's (48 vs 44) and use 15px text. */
const SIGN_IN_INPUT = {
  '& .MuiOutlinedInput-input': { height: 48, px: '14px', fontSize: 15 },
} as const;

/** The design's sign-in states, plus "failed" for an answer it didn't plan (500, offline). */
type Failure = 'wrong-credentials' | 'too-many-attempts' | 'failed' | null;

function failureOf(error: unknown): Failure {
  if (!error) return null;
  if (error instanceof ApiError) {
    if (error.status === 401) return 'wrong-credentials';
    if (error.status === 429) return 'too-many-attempts';
    if (error.status === 400) return null; // shown under the fields
  }
  return 'failed';
}

/** The right half of the sign-in page. On success, opens the Dashboard. */
export function SignInForm() {
  const t = useMessages();
  const words = t.shell.signIn;
  const router = useRouter();
  const signIn = useSignIn();
  const { reset } = signIn;
  const focus = useFocusAfterRender();
  const [temporary, setTemporary] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [changed, setChanged] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const failure = failureOf(signIn.error);
  const apiError = signIn.error instanceof ApiError ? signIn.error : null;
  const emailError = apiFieldError(apiError, 'email');
  const passwordError = apiFieldError(apiError, 'password');
  // How long the API asked to wait (Retry-After), if it said.
  const wait = apiError?.retryAfter;

  // The button comes back when the API allows another try: after the wait it
  // asked for, or a minute ("Try again in a minute").
  useEffect(() => {
    if (failure !== 'too-many-attempts') return;
    const timer = setTimeout(reset, (wait ?? 60) * 1000);
    return () => clearTimeout(timer);
  }, [failure, reset, wait]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setChanged(false);
    signIn.mutate(
      { email: email.trim(), password },
      {
        onError: (error, credentials) => {
          if (
            error instanceof ApiError &&
            error.status === 401 &&
            error.body.code === 'password_change_required'
          ) {
            setEmail(credentials.email);
            setPassword('');
            setShowPassword(false);
            setTemporary(credentials);
            reset();
            focus('first-new-password');
          }
        },
        onSuccess: () => {
          // Next keeps this page in the document, hidden: don't leave the password in it.
          setPassword('');
          reset();
          router.replace('/dashboard');
        },
      },
    );
  };

  return (
    <Box
      component="main"
      sx={{
        flex: '1 1 480px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: 6,
        pt: 20,
        pb: 12,
        [STACKED]: { alignItems: 'flex-start', pb: 8 },
        // For the language switch in the top corner.
        position: 'relative',
      }}
    >
      <Box sx={{ position: 'absolute', top: 24, right: 24 }}>
        <LanguageSwitch variant="surface" />
      </Box>
      {temporary ? (
        <FirstPasswordForm
          credentials={temporary}
          onExit={(completed) => {
            setTemporary(null);
            setChanged(completed);
            focus('password');
          }}
        />
      ) : (
        <Box
          component="form"
          noValidate
          onSubmit={submit}
          sx={{
            width: '100%',
            maxWidth: 400,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="h1">{t.common.signIn}</Typography>
            <Typography
              sx={{ fontSize: 15, lineHeight: '22px', color: 'text.secondary' }}
            >
              {words.intro}
            </Typography>
          </Box>

          {failure === 'wrong-credentials' && (
            <Alert
              severity="error"
              icon={<ErrorOutlineOutlined fontSize="inherit" />}
            >
              {words.wrongCredentials}
            </Alert>
          )}
          {failure === 'too-many-attempts' && (
            <Alert
              severity="warning"
              icon={<AccessTimeOutlined fontSize="inherit" />}
            >
              {words.tooManyAttempts(wait)}
            </Alert>
          )}
          {failure === 'failed' && (
            <Alert
              severity="error"
              icon={<ErrorOutlineOutlined fontSize="inherit" />}
            >
              {words.failed}
            </Alert>
          )}
          {changed && (
            <Alert severity="success" role="status">
              {words.changed}
            </Alert>
          )}
          {!changed && signIn.isIdle && (
            // Reads the URL, which isn't known while the page is prerendered.
            <Suspense fallback={null}>
              <SessionEndedNotice />
            </Suspense>
          )}

          <FormField id="email" label={words.email} error={emailError} gap={2}>
            <OutlinedInput
              id="email"
              type="email"
              readOnly={signIn.isPending}
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              inputProps={{
                'aria-describedby': describedBy('email', emailError),
              }}
              sx={SIGN_IN_INPUT}
            />
          </FormField>

          <FormField
            id="password"
            label={words.password}
            error={passwordError}
            gap={2}
          >
            <OutlinedInput
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              readOnly={signIn.isPending}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              // A wrong password marks this field only: the email isn't called wrong.
              error={Boolean(passwordError) || failure === 'wrong-credentials'}
              inputProps={{
                'aria-describedby': describedBy('password', passwordError),
              }}
              sx={{ ...SIGN_IN_INPUT, pr: '2px' }}
              endAdornment={
                <InputAdornment position="end">
                  <IconButton
                    aria-label={
                      showPassword ? words.hidePassword : words.showPassword
                    }
                    onClick={() => setShowPassword((shown) => !shown)}
                    size="large"
                    sx={{ color: 'text.secondary' }}
                  >
                    {showPassword ? (
                      <VisibilityOffOutlined />
                    ) : (
                      <VisibilityOutlined />
                    )}
                  </IconButton>
                </InputAdornment>
              }
            />
          </FormField>

          <Typography
            sx={{
              mt: -2,
              fontSize: 13,
              lineHeight: '20px',
              color: 'text.secondary',
            }}
          >
            {words.forgot}
          </Typography>

          <Button
            type="submit"
            fullWidth
            loading={signIn.isPending}
            disabled={failure === 'too-many-attempts'}
            sx={{ minHeight: 48, fontSize: 15, fontWeight: 600 }}
          >
            {t.common.signIn}
          </Button>
        </Box>
      )}
    </Box>
  );
}

/** "Your session ended": shown when the app sent the user here because their session ran out. */
function SessionEndedNotice() {
  const t = useMessages();
  const reason = useSearchParams().get('reason');
  if (reason !== 'session-ended') return null;
  return (
    <Alert
      severity="info"
      role="status"
      icon={<LockOutlined fontSize="inherit" />}
    >
      {t.shell.signIn.sessionEnded}
    </Alert>
  );
}
