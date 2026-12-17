'use client';

import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import OutlinedInput from '@mui/material/OutlinedInput';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useFocusAfterRender } from '@/components/a11y/useFocusAfterRender';
import { describedBy, FormField } from '@/components/form/FormField';
import { useMessages } from '@/i18n/I18nProvider';
import { api, ApiError, unwrap } from '@/lib/api/client';
import { PASSWORD_MIN } from '../passwords';

interface Props {
  credentials: { email: string; password: string };
  onExit: (completed: boolean) => void;
}

/** The temporary credential stays on the sign-in page until submit or cancel. */
export function FirstPasswordForm({ credentials, onExit }: Props) {
  const { shell } = useMessages();
  const words = shell.signIn;
  const focus = useFocusAfterRender();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const change = useMutation({
    gcTime: 0,
    retry: false,
    mutationFn: async () =>
      unwrap(
        await api.POST('/auth/first-password', {
          body: { ...credentials, newPassword: password },
        }),
      ),
    onSuccess: () => onExit(true),
  });
  const apiError = change.error instanceof ApiError ? change.error : null;
  const passwordError =
    password.length < PASSWORD_MIN
      ? shell.password.tooShort(PASSWORD_MIN)
      : password === credentials.password || apiError?.status === 422
        ? words.different
        : undefined;
  const mismatch =
    password !== confirmation ? shell.settings.mismatch : undefined;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (passwordError || mismatch) {
      focus(passwordError ? 'first-new-password' : 'first-confirm-password');
      return;
    }
    change.mutate();
  };
  return (
    <Box
      component="form"
      noValidate
      onSubmit={submit}
      sx={{
        width: '100%',
        maxWidth: 400,
        display: 'flex',
        flexDirection: 'column',
        gap: 5,
      }}
    >
      <Box>
        <Typography variant="h1">{words.firstTitle}</Typography>
        <Typography
          sx={{
            mt: 2,
            fontSize: 15,
            color: 'text.secondary',
            overflowWrap: 'anywhere',
          }}
        >
          {words.firstIntro(credentials.email)}
        </Typography>
      </Box>
      <input
        type="hidden"
        name="username"
        autoComplete="username"
        value={credentials.email}
      />
      {change.isError && apiError?.status !== 422 && (
        <Alert severity="error">
          {apiError?.status === 401
            ? words.firstInvalid
            : apiError?.status === 429
              ? words.tooManyAttempts(apiError.retryAfter)
              : words.firstFailed}
        </Alert>
      )}
      <NewPasswordField
        id="first-new-password"
        label={shell.settings.newPassword}
        value={password}
        onChange={(v) => {
          setPassword(v);
          change.reset();
        }}
        readOnly={change.isPending}
        hint={shell.password.hint(PASSWORD_MIN)}
        error={submitted ? passwordError : undefined}
      />
      <NewPasswordField
        id="first-confirm-password"
        label={shell.settings.confirmPassword}
        value={confirmation}
        onChange={setConfirmation}
        readOnly={change.isPending}
        error={submitted ? mismatch : undefined}
      />
      <Box sx={{ display: 'grid', gap: 2 }}>
        <Button
          type="submit"
          fullWidth
          loading={change.isPending}
          sx={{ minHeight: 48, fontSize: 15, fontWeight: 600 }}
        >
          {shell.settings.changePassword}
        </Button>
        <Button
          type="button"
          variant="text"
          disabled={change.isPending}
          onClick={() => onExit(false)}
        >
          {words.backToSignIn}
        </Button>
      </Box>
    </Box>
  );
}

function NewPasswordField({
  id,
  label,
  value,
  onChange,
  readOnly,
  hint,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  hint?: string;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);
  const words = useMessages().shell.signIn;
  return (
    <FormField id={id} label={label} error={error} hint={hint} gap={2}>
      <OutlinedInput
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        readOnly={readOnly}
        autoComplete="new-password"
        onChange={(e) => onChange(e.target.value)}
        inputProps={{
          maxLength: 1024,
          'aria-describedby': describedBy(id, error, hint),
        }}
        sx={{ minHeight: 48, pr: '2px' }}
        endAdornment={
          <InputAdornment position="end">
            <IconButton
              type="button"
              aria-label={
                visible ? words.hideField(label) : words.showField(label)
              }
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setVisible((v) => !v)}
            >
              {visible ? <VisibilityOffOutlined /> : <VisibilityOutlined />}
            </IconButton>
          </InputAdornment>
        }
      />
    </FormField>
  );
}
