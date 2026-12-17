'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import OutlinedInput from '@mui/material/OutlinedInput';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useColorScheme } from '@mui/material/styles';
import { type FormEvent, type ReactNode, useId, useState } from 'react';
import { useFocusAfterRender } from '@/components/a11y/useFocusAfterRender';
import { apiFieldError } from '@/components/feedback/ApiText';
import { useToast } from '@/components/feedback/Toaster';
import { describedBy, FormField } from '@/components/form/FormField';
import { LanguageSwitch } from '@/components/layout/LanguageSwitch';
import { PageHeader } from '@/components/layout/PageHeader';
import { PASSWORD_MIN, passwordError } from '@/features/auth/passwords';
import { useCurrentUser } from '@/features/auth/session';
import { useLocale, useMessages } from '@/i18n/I18nProvider';
import { ApiError } from '@/lib/api/client';
import { useChangePassword } from '../api';

const GRID = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
  gap: 4,
} as const;
/** The blocks under the heading: a rule above each. */
const BLOCK = { pt: 4.5, borderTop: 1, borderColor: 'dpp.separator' } as const;

/** Settings: your account (read-only), your password, the theme and the language. */
export function SettingsView() {
  const t = useMessages();
  const headingId = useId();
  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader title={t.common.settings} />
      <Card
        component="section"
        aria-labelledby={headingId}
        sx={{
          maxWidth: 880,
          p: { xs: 5, sm: 6 },
          display: 'flex',
          flexDirection: 'column',
          gap: 5.5,
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Typography variant="h3" component="h2" id={headingId}>
            {t.shell.settings.account}
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            {t.shell.settings.intro}
          </Typography>
        </Box>
        <Profile />
        <ChangePassword />
        <Appearance />
        <Language />
      </Card>
    </Stack>
  );
}

/** Name and email, read-only: an administrator set them. */
function Profile() {
  const t = useMessages();
  const user = useCurrentUser().data;
  const fields = [
    { label: t.shell.settings.name, value: user?.name },
    { label: t.shell.settings.email, value: user?.email },
  ];
  return (
    <Box component="dl" sx={{ ...GRID, m: 0 }}>
      {fields.map((field) => (
        <Box
          key={field.label}
          sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}
        >
          <Box
            component="dt"
            sx={{ fontSize: 14, fontWeight: 500, lineHeight: '20px' }}
          >
            {field.label}
          </Box>
          <Box
            component="dd"
            sx={{
              m: 0,
              minHeight: 44,
              px: 3,
              py: 2.5,
              display: 'flex',
              alignItems: 'center',
              border: 1,
              borderColor: 'divider',
              borderRadius: '8px',
              bgcolor: 'dpp.surfaceMuted',
              color: 'dpp.textBody',
              fontSize: 14,
              overflowWrap: 'anywhere',
            }}
          >
            {field.value ?? <Skeleton width={180} />}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

const PASSWORD_FIELDS = ['current', 'next', 'confirm'] as const;
type PasswordField = (typeof PASSWORD_FIELDS)[number];
type PasswordErrors = Partial<Record<PasswordField, ReactNode>>;

/** Current password, then the new one twice. Your other sign-ins end. */
function ChangePassword() {
  const t = useMessages();
  const words = t.shell.settings;
  const locale = useLocale();
  const toast = useToast();
  const change = useChangePassword();
  const email = useCurrentUser().data?.email ?? '';
  const focus = useFocusAfterRender();
  const base = useId();
  const ids = {
    current: `${base}-current`,
    next: `${base}-new`,
    confirm: `${base}-confirm`,
    submit: `${base}-submit`,
  };
  const [values, setValues] = useState<Record<PasswordField, string>>({
    current: '',
    next: '',
    confirm: '',
  });
  const [errors, setErrors] = useState<PasswordErrors>({});

  const set = (field: PasswordField) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const showErrors = (found: PasswordErrors) => {
    setErrors(found);
    const first = PASSWORD_FIELDS.find((field) => found[field]);
    if (first) focus(ids[first]);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found: PasswordErrors = {};
    if (!values.current) found.current = words.enterCurrent;
    const tooShort = passwordError(values.next, locale);
    if (tooShort) found.next = tooShort;
    else if (values.confirm !== values.next) {
      found.confirm = words.mismatch;
    }
    if (Object.keys(found).length > 0) {
      showErrors(found);
      return;
    }
    change.mutate(
      { currentPassword: values.current, newPassword: values.next },
      {
        onSuccess: () => {
          setValues({ current: '', next: '', confirm: '' });
          toast.success(words.changed);
          // The button was disabled while saving, which drops focus.
          focus(ids.submit);
        },
        onError: (error) => {
          const fromServer: PasswordErrors = {};
          if (error instanceof ApiError) {
            const current = apiFieldError(error, 'currentPassword');
            const next = apiFieldError(error, 'newPassword');
            if (current) fromServer.current = current;
            if (next) fromServer.next = next;
          }
          if (Object.keys(fromServer).length > 0) {
            showErrors(fromServer);
          } else {
            toast.error(error);
            focus(ids.submit);
          }
        },
      },
    );
  };

  const nextHint = t.shell.password.hint(PASSWORD_MIN);

  return (
    <Box
      component="form"
      noValidate
      aria-labelledby={`${base}-heading`}
      onSubmit={submit}
      sx={{ ...BLOCK, display: 'flex', flexDirection: 'column', gap: 3.5 }}
    >
      <Typography variant="h5" component="h3" id={`${base}-heading`}>
        {words.changePassword}
      </Typography>
      {/* For password managers: whose password this is. */}
      <input
        type="email"
        name="username"
        autoComplete="username"
        value={email}
        readOnly
        hidden
      />
      <Box sx={{ maxWidth: 400 }}>
        <FormField
          id={ids.current}
          label={words.currentPassword}
          error={errors.current}
        >
          <OutlinedInput
            id={ids.current}
            type="password"
            autoComplete="current-password"
            value={values.current}
            onChange={(event) => set('current')(event.target.value)}
            inputProps={{
              'aria-describedby': describedBy(ids.current, errors.current),
            }}
          />
        </FormField>
      </Box>
      <Box sx={GRID}>
        <FormField
          id={ids.next}
          label={words.newPassword}
          error={errors.next}
          hint={nextHint}
        >
          <OutlinedInput
            id={ids.next}
            type="password"
            autoComplete="new-password"
            value={values.next}
            onChange={(event) => set('next')(event.target.value)}
            inputProps={{
              'aria-describedby': describedBy(ids.next, errors.next, nextHint),
            }}
          />
        </FormField>
        <FormField
          id={ids.confirm}
          label={words.confirmPassword}
          error={errors.confirm}
        >
          <OutlinedInput
            id={ids.confirm}
            type="password"
            autoComplete="new-password"
            value={values.confirm}
            onChange={(event) => set('confirm')(event.target.value)}
            inputProps={{
              'aria-describedby': describedBy(ids.confirm, errors.confirm),
            }}
          />
        </FormField>
      </Box>
      <Box>
        <Button
          id={ids.submit}
          type="submit"
          color="inverse"
          loading={change.isPending}
        >
          {words.changePassword}
        </Button>
      </Box>
    </Box>
  );
}

type Mode = 'light' | 'dark' | 'system';

const MODES: Mode[] = ['light', 'dark', 'system'];

/**
 * Light, Dark or Match system, applied at once and saved in this browser:
 * the same setting as the sidebar's Light / Dark switch. Nothing is chosen
 * until the page has loaded and the saved setting is known.
 */
function Appearance() {
  const t = useMessages();
  const { mode, setMode } = useColorScheme();
  const base = useId();
  return (
    <FormControl component="fieldset" sx={{ ...BLOCK, gap: 2.5 }}>
      <FormLabel component="legend" sx={{ float: 'left', mb: 2.5 }}>
        {t.shell.settings.appearance}
      </FormLabel>
      <RadioGroup
        name={`${base}-appearance`}
        value={mode ?? ''}
        onChange={(event) => setMode(event.target.value as Mode)}
        aria-describedby={`${base}-hint`}
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: 3,
          clear: 'both',
        }}
      >
        {MODES.map((option) => {
          const checked = option === mode;
          return (
            <Box
              key={option}
              component="label"
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 2.5,
                // 2px when chosen, with 1px less padding, so nothing shifts.
                p: checked ? '11px' : 3,
                borderRadius: '12px',
                bgcolor: 'background.paper',
                cursor: 'pointer',
                border: checked ? 2 : 1,
                borderColor: checked ? 'primary.main' : 'dpp.inputBorder',
              }}
            >
              <ThemePreview mode={option} />
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 2,
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                <Radio
                  value={option}
                  sx={{ p: 0, '& svg': { fontSize: 20 } }}
                />
                {t.shell.theme[option]}
              </Box>
            </Box>
          );
        })}
      </RadioGroup>
      <FormHelperText id={`${base}-hint`} sx={{ m: 0 }}>
        {t.shell.settings.appearanceSaved}
      </FormHelperText>
    </FormControl>
  );
}

/**
 * English or Italian: the sidebar's switch, here next to the theme. Applied
 * at once and saved in this browser.
 */
function Language() {
  const t = useMessages();
  return (
    <Box
      sx={{
        ...BLOCK,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 2.5,
      }}
    >
      {/* The switch is a group named "Language" itself: this is its visible name. */}
      <Typography aria-hidden sx={{ fontSize: 14, fontWeight: 500 }}>
        {t.common.language}
      </Typography>
      <LanguageSwitch variant="surface" />
      <FormHelperText sx={{ m: 0 }}>
        {t.shell.settings.languageSaved}
      </FormHelperText>
    </Box>
  );
}

/** A tiny back office: the dark sidebar strip, then the page. Same colours in both themes. */
function ThemePreview({ mode }: { mode: Mode }) {
  const page =
    mode === 'light'
      ? {
          border: '#E5E5E5',
          bg: '#F6F6F6',
          bar: '#BDBDBD',
          card: '#FFFFFF',
          cardBorder: '#E5E5E5',
        }
      : mode === 'dark'
        ? {
            border: '#332E33',
            bg: '#0F0D0F',
            bar: '#4A444A',
            card: '#1A171A',
            cardBorder: '#332E33',
          }
        : null;
  return (
    <Box
      aria-hidden
      sx={{
        height: 72,
        display: 'flex',
        borderRadius: '8px',
        overflow: 'hidden',
        border: 1,
        borderColor: page?.border ?? '#BDBDBD',
      }}
    >
      <Box sx={{ width: '28%', bgcolor: '#090709' }} />
      {page ? (
        <Box
          sx={{
            flex: 1,
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
            bgcolor: page.bg,
          }}
        >
          <Box
            sx={{
              height: 8,
              width: '60%',
              borderRadius: '4px',
              bgcolor: page.bar,
            }}
          />
          <Box
            sx={{
              flex: 1,
              borderRadius: '6px',
              bgcolor: page.card,
              border: `1px solid ${page.cardBorder}`,
            }}
          />
        </Box>
      ) : (
        <Box
          sx={{
            flex: 1,
            background:
              'linear-gradient(110deg, #F6F6F6 0 50%, #0F0D0F 50% 100%)',
          }}
        />
      )}
    </Box>
  );
}
