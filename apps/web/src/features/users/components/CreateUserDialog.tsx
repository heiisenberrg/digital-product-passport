'use client';

import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Button from '@mui/material/Button';
import DialogContent from '@mui/material/DialogContent';
import OutlinedInput from '@mui/material/OutlinedInput';
import { type FormEvent, type ReactNode, useId, useState } from 'react';
import { useFocusAfterRender } from '@/components/a11y/useFocusAfterRender';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { apiFieldError } from '@/components/feedback/ApiText';
import { useToast } from '@/components/feedback/Toaster';
import { describedBy, FormField } from '@/components/form/FormField';
import { PASSWORD_MIN } from '@/features/auth/passwords';
import type { UserRole } from '@/features/auth/session';
import { useMessages } from '@/i18n/I18nProvider';
import { ApiError } from '@/lib/api/client';
import { useCreateUser } from '../api';
import { RoleField } from './RoleField';

const FIELDS = ['name', 'email', 'role', 'password'] as const;
type Field = (typeof FIELDS)[number];
type Errors = Partial<Record<Field, ReactNode>>;

/** The API's limits (users.schemas.ts). */
const NAME_MAX = 100;
const EMAIL_MAX = 254;

interface CreateUserDialogProps {
  open: boolean;
  onClose: () => void;
}

/** "Create user": the administrator sets a first password and shares it. */
export function CreateUserDialog({ open, onClose }: CreateUserDialogProps) {
  const t = useMessages();
  const words = t.admin.users;
  const toast = useToast();
  const create = useCreateUser();
  const focus = useFocusAfterRender();
  const base = useId();
  const ids = {
    name: `${base}-name`,
    email: `${base}-email`,
    role: `${base}-role`,
    password: `${base}-password`,
  };
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('EDITOR');
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  const clear = (field: Field) =>
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });

  const showErrors = (found: Errors) => {
    setErrors(found);
    const first = FIELDS.find((field) => found[field]);
    if (first)
      focus(first === 'role' ? `${ids.role}-${role}-input` : ids[first]);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found: Errors = {};
    if (!name.trim()) found.name = words.create.enterName;
    if (!email.trim()) found.email = words.create.enterEmail;
    // The API's rule (PASSWORD_MIN), worded here so it follows the language.
    if (password.length < PASSWORD_MIN)
      found.password = words.passwordTooShort(PASSWORD_MIN);
    if (Object.keys(found).length > 0) {
      showErrors(found);
      return;
    }
    create.mutate(
      { name, email, role, password },
      {
        onSuccess: (created) => {
          toast.success(words.create.added(created.name));
          onClose();
        },
        onError: (error) => {
          const fromServer: Errors = {};
          if (error instanceof ApiError) {
            for (const field of FIELDS) {
              const message = apiFieldError(error, field);
              if (message) fromServer[field] = message;
            }
          }
          if (Object.keys(fromServer).length > 0) showErrors(fromServer);
          else toast.error(error);
        },
      },
    );
  };

  const passwordHint = words.create.passwordHint(PASSWORD_MIN);

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title={words.createUser}
      maxWidth={520}
      onSubmit={submit}
      busy={create.isPending}
      actions={
        <>
          <Button
            variant="outlined"
            color="inherit"
            onClick={onClose}
            disabled={create.isPending}
          >
            {t.common.cancel}
          </Button>
          <Button type="submit" loading={create.isPending}>
            {words.createUser}
          </Button>
        </>
      }
    >
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <FormField id={ids.name} label={t.admin.name} error={errors.name}>
          <OutlinedInput
            id={ids.name}
            autoFocus
            value={name}
            autoComplete="off"
            onChange={(event) => {
              setName(event.target.value);
              clear('name');
            }}
            inputProps={{
              maxLength: NAME_MAX,
              'aria-describedby': describedBy(ids.name, errors.name),
            }}
          />
        </FormField>
        <FormField
          id={ids.email}
          label={words.columns.email}
          error={errors.email}
        >
          <OutlinedInput
            id={ids.email}
            type="email"
            value={email}
            autoComplete="off"
            onChange={(event) => {
              setEmail(event.target.value);
              clear('email');
            }}
            inputProps={{
              maxLength: EMAIL_MAX,
              'aria-describedby': describedBy(ids.email, errors.email),
            }}
          />
        </FormField>
        <RoleField
          id={ids.role}
          value={role}
          onChange={(next) => {
            setRole(next);
            clear('role');
          }}
          error={errors.role}
        />
        <FormField
          id={ids.password}
          label={words.create.temporaryPassword}
          error={errors.password}
          hint={passwordHint}
        >
          <OutlinedInput
            id={ids.password}
            type={showPassword ? 'text' : 'password'}
            endAdornment={
              <InputAdornment position="end">
                <IconButton
                  type="button"
                  edge="end"
                  aria-label={
                    showPassword
                      ? t.shell.signIn.hidePassword
                      : t.shell.signIn.showPassword
                  }
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setShowPassword((shown) => !shown)}
                >
                  {showPassword ? (
                    <VisibilityOffOutlined />
                  ) : (
                    <VisibilityOutlined />
                  )}
                </IconButton>
              </InputAdornment>
            }
            value={password}
            autoComplete="new-password"
            onChange={(event) => {
              setPassword(event.target.value);
              clear('password');
            }}
            inputProps={{
              'aria-describedby': describedBy(
                ids.password,
                errors.password,
                passwordHint,
              ),
            }}
          />
        </FormField>
      </DialogContent>
    </AppDialog>
  );
}
