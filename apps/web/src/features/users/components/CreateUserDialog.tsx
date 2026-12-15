'use client';

import Button from '@mui/material/Button';
import DialogContent from '@mui/material/DialogContent';
import OutlinedInput from '@mui/material/OutlinedInput';
import { type FormEvent, useId, useState } from 'react';
import { useFocusAfterRender } from '@/components/a11y/useFocusAfterRender';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { useToast } from '@/components/feedback/Toaster';
import { describedBy, FormField } from '@/components/form/FormField';
import { PASSWORD_MIN, passwordError } from '@/features/auth/passwords';
import type { UserRole } from '@/features/auth/session';
import { ApiError } from '@/lib/api/client';
import { useCreateUser } from '../api';
import { RoleField } from './RoleField';

const FIELDS = ['name', 'email', 'role', 'password'] as const;
type Field = (typeof FIELDS)[number];
type Errors = Partial<Record<Field, string>>;

/** The API's limits (users.schemas.ts). */
const NAME_MAX = 100;
const EMAIL_MAX = 254;

interface CreateUserDialogProps {
  open: boolean;
  onClose: () => void;
}

/** "Create user": the administrator sets a first password and shares it. */
export function CreateUserDialog({ open, onClose }: CreateUserDialogProps) {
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
    if (!name.trim()) found.name = 'Enter their name.';
    if (!email.trim()) found.email = 'Enter a valid email address.';
    const tooShort = passwordError(password);
    if (tooShort) found.password = tooShort;
    if (Object.keys(found).length > 0) {
      showErrors(found);
      return;
    }
    create.mutate(
      { name, email, role, password },
      {
        onSuccess: (created) => {
          toast.success(`Added ${created.name}.`);
          onClose();
        },
        onError: (error) => {
          const fromServer: Errors = {};
          if (error instanceof ApiError) {
            for (const field of FIELDS) {
              const message = error.fieldError(field);
              if (message) fromServer[field] = message;
            }
          }
          if (Object.keys(fromServer).length > 0) showErrors(fromServer);
          else toast.error(error);
        },
      },
    );
  };

  const passwordHint = `At least ${PASSWORD_MIN} characters. Share the password with them securely. They can change it in Settings.`;

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title="Create user"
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
            Cancel
          </Button>
          <Button type="submit" loading={create.isPending}>
            Create user
          </Button>
        </>
      }
    >
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <FormField id={ids.name} label="Name" error={errors.name}>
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
        <FormField id={ids.email} label="Email" error={errors.email}>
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
          label="Initial password"
          error={errors.password}
          hint={passwordHint}
        >
          <OutlinedInput
            id={ids.password}
            type="password"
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
