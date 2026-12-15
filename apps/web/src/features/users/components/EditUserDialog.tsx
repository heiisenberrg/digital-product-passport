'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import DialogContent from '@mui/material/DialogContent';
import FormHelperText from '@mui/material/FormHelperText';
import Link from '@mui/material/Link';
import OutlinedInput from '@mui/material/OutlinedInput';
import Switch from '@mui/material/Switch';
import NextLink from 'next/link';
import { type FormEvent, useId, useState } from 'react';
import { useFocusAfterRender } from '@/components/a11y/useFocusAfterRender';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { useToast } from '@/components/feedback/Toaster';
import { describedBy, FormField } from '@/components/form/FormField';
import { PASSWORD_MIN, passwordError } from '@/features/auth/passwords';
import type { UserRole } from '@/features/auth/session';
import { ApiError } from '@/lib/api/client';
import { type UpdateUserInput, type User, useUpdateUser } from '../api';
import { RoleField } from './RoleField';

const FIELDS = ['role', 'isActive', 'password'] as const;
type Field = (typeof FIELDS)[number];
type Errors = Partial<Record<Field, string>>;

export const LAST_ADMIN_ROLE =
  'You can’t change the role of the last active administrator.';
export const LAST_ADMIN_ACTIVE = 'The last active administrator stays active.';
export const OWN_ACCOUNT_ACTIVE = 'You can’t deactivate your own account.';

const HINT = { fontSize: 13, lineHeight: '18px', color: 'text.secondary' };

interface EditUserDialogProps {
  open: boolean;
  onClose: () => void;
  user: User;
  /** The signed-in administrator. */
  meId: string;
  /** The organization's active administrators, counted from the list. */
  activeAdmins: number;
}

/**
 * "Edit {name}": role, active state and a new password. Name and email are
 * fixed. The last active administrator keeps the role and stays active, and
 * your own password is changed in Settings.
 */
export function EditUserDialog({
  open,
  onClose,
  user,
  meId,
  activeAdmins,
}: EditUserDialogProps) {
  const toast = useToast();
  const update = useUpdateUser();
  const focus = useFocusAfterRender();
  const base = useId();
  const ids = {
    role: `${base}-role`,
    isActive: `${base}-active`,
    password: `${base}-password`,
  };
  const [role, setRole] = useState<UserRole>(user.role);
  const [isActive, setIsActive] = useState(user.isActive);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  const self = user.id === meId;
  const lastAdmin = user.role === 'ADMIN' && user.isActive && activeAdmins <= 1;
  const activeHint = lastAdmin
    ? LAST_ADMIN_ACTIVE
    : self
      ? OWN_ACCOUNT_ACTIVE
      : 'Deactivated users can’t sign in.';
  const roleHint =
    self && role === 'EDITOR' && user.role === 'ADMIN'
      ? 'You’ll no longer see Users, Categories or Organization.'
      : undefined;
  const passwordHint = `At least ${PASSWORD_MIN} characters. Use this to reset a forgotten password, then share it with them securely.`;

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
    const body: UpdateUserInput = {};
    if (role !== user.role) body.role = role;
    if (isActive !== user.isActive) body.isActive = isActive;
    if (password) {
      const tooShort = passwordError(password);
      if (tooShort) {
        showErrors({ password: tooShort });
        return;
      }
      body.password = password;
    }
    if (Object.keys(body).length === 0) {
      onClose();
      return;
    }
    update.mutate(
      { id: user.id, ...body },
      {
        onSuccess: () => {
          toast.success(`Saved changes to ${user.name}.`);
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

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title={`Edit ${user.name}`}
      maxWidth={520}
      onSubmit={submit}
      busy={update.isPending}
      actions={
        <>
          <Button
            variant="outlined"
            color="inherit"
            onClick={onClose}
            disabled={update.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" color="inverse" loading={update.isPending}>
            Save changes
          </Button>
        </>
      }
    >
      <DialogContent
        sx={{ display: 'flex', flexDirection: 'column', gap: 4.5 }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Box sx={{ fontSize: 15, fontWeight: 600, lineHeight: '22px' }}>
            {user.name}
          </Box>
          <Box sx={{ ...HINT, overflowWrap: 'anywhere' }}>{user.email}</Box>
        </Box>

        <RoleField
          id={ids.role}
          value={role}
          onChange={(next) => {
            setRole(next);
            clear('role');
          }}
          lockedOut={lastAdmin ? 'EDITOR' : undefined}
          error={errors.role ?? (lastAdmin ? LAST_ADMIN_ROLE : undefined)}
          hint={roleHint}
        />

        <ActiveRow
          id={ids.isActive}
          checked={isActive}
          disabled={lastAdmin || self}
          hint={activeHint}
          error={errors.isActive}
          onChange={(next) => {
            setIsActive(next);
            clear('isActive');
          }}
        />

        {self ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ fontSize: 14, fontWeight: 500 }}>Password</Box>
            <Box sx={HINT}>
              Change your own password in{' '}
              <Link component={NextLink} href="/settings">
                Settings
              </Link>
              , where your current one is asked for.
            </Box>
          </Box>
        ) : (
          <FormField
            id={ids.password}
            label="Set a new password"
            error={errors.password}
            hint={passwordHint}
          >
            <OutlinedInput
              id={ids.password}
              type="password"
              value={password}
              placeholder="Leave empty to keep the current password"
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
        )}
      </DialogContent>
    </AppDialog>
  );
}

/** "Active", its hint, and the design's switch with a Yes / No label. */
function ActiveRow({
  id,
  checked,
  disabled,
  hint,
  error,
  onChange,
}: {
  id: string;
  checked: boolean;
  disabled: boolean;
  hint: string;
  error?: string;
  onChange: (checked: boolean) => void;
}) {
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 4,
        py: 3.5,
        borderTop: 1,
        borderBottom: 1,
        borderColor: 'dpp.separator',
      }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        <Box
          component="span"
          id={labelId}
          sx={{ fontSize: 14, fontWeight: 500, lineHeight: '20px' }}
        >
          Active
        </Box>
        <Box component="span" id={hintId} sx={HINT}>
          {hint}
        </Box>
        {error && (
          <FormHelperText id={errorId} error role="alert" sx={{ m: 0 }}>
            {error}
          </FormHelperText>
        )}
      </Box>
      <Box
        component="label"
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 2.5,
          minHeight: 44,
          fontSize: 14,
          fontWeight: 600,
          color: disabled ? 'text.disabled' : 'text.primary',
          cursor: disabled ? 'not-allowed' : 'pointer',
        }}
      >
        <Switch
          id={id}
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          slotProps={{
            input: {
              'aria-labelledby': labelId,
              'aria-describedby': error ? `${hintId} ${errorId}` : hintId,
            },
          }}
          sx={SWITCH}
        />
        <span aria-hidden>{checked ? 'Yes' : 'No'}</span>
      </Box>
    </Box>
  );
}

/** The design's switch: a 44×24 track, black when on, and an 18px knob. */
const SWITCH = {
  width: 44,
  height: 24,
  p: 0,
  overflow: 'visible',
  '& .MuiSwitch-switchBase': {
    p: '3px',
    color: 'background.paper',
    '&.Mui-checked': {
      transform: 'translateX(20px)',
      color: 'background.paper',
      '& + .MuiSwitch-track': { bgcolor: 'inverse.main', opacity: 1 },
    },
    // MUI tints a checked, disabled knob with the primary colour; the design
    // keeps it plain on a grey track.
    '&.Mui-disabled, &.Mui-checked.Mui-disabled': { color: 'background.paper' },
    '&.Mui-disabled + .MuiSwitch-track, &.Mui-checked.Mui-disabled + .MuiSwitch-track':
      { bgcolor: 'dpp.inputBorder', opacity: 1 },
    '&.Mui-focusVisible + .MuiSwitch-track': {
      outline: '2px solid',
      outlineColor: 'primary.main',
      outlineOffset: '2px',
    },
  },
  '& .MuiSwitch-thumb': { width: 18, height: 18, boxShadow: 'none' },
  '& .MuiSwitch-track': {
    borderRadius: '12px',
    bgcolor: 'dpp.inputBorder',
    opacity: 1,
  },
} as const;
