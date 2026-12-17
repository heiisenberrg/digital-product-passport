'use client';

import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import type { ReactNode } from 'react';
import type { UserRole } from '@/features/auth/session';
import { useMessages } from '@/i18n/I18nProvider';
import type { Messages } from '@/i18n/messages';

const ROLES: UserRole[] = ['ADMIN', 'EDITOR'];

/** "Administrator" or "Editor", in the interface's language. */
export function roleName(t: Messages, role: UserRole): string {
  return role === 'ADMIN' ? t.common.administrator : t.common.editor;
}

interface RoleFieldProps {
  /** Prefix for the field's ids (from useId). Each radio is `${id}-${role}-input`. */
  id: string;
  value: UserRole;
  onChange: (role: UserRole) => void;
  /** This role can't be chosen (Editor, for the last active administrator). */
  lockedOut?: UserRole;
  /** Red, under the cards: why a role can't be chosen, or the server's refusal. */
  error?: ReactNode;
  /** Grey, under the cards. */
  hint?: string;
}

/**
 * "Role": a card per role, each with what it may do. The chosen card gets
 * the design's 2px indigo border, with 1px less padding so nothing shifts.
 */
export function RoleField({
  id,
  value,
  onChange,
  lockedOut,
  error,
  hint,
}: RoleFieldProps) {
  const t = useMessages();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  return (
    <FormControl component="fieldset" error={Boolean(error)}>
      <FormLabel component="legend" sx={{ mb: 2 }}>
        {t.admin.users.role}
      </FormLabel>
      <RadioGroup
        name={`${id}-role`}
        value={value}
        onChange={(event) => onChange(event.target.value as UserRole)}
        aria-describedby={
          [error && errorId, hint && hintId].filter(Boolean).join(' ') ||
          undefined
        }
        sx={{ gap: 2 }}
      >
        {ROLES.map((role) => {
          const checked = role === value;
          const disabled = role === lockedOut;
          const titleId = `${id}-${role}`;
          return (
            <Box
              key={role}
              component="label"
              sx={{
                display: 'flex',
                gap: 3,
                p: checked ? '11px' : 3,
                border: checked ? 2 : 1,
                borderColor: checked ? 'primary.main' : 'dpp.inputBorder',
                borderRadius: '10px',
                cursor: disabled ? 'not-allowed' : 'pointer',
                color: disabled ? 'text.disabled' : 'text.primary',
              }}
            >
              <Radio
                value={role}
                disabled={disabled}
                slotProps={{
                  input: {
                    id: `${titleId}-input`,
                    'aria-labelledby': titleId,
                    'aria-describedby': `${titleId}-description`,
                  },
                }}
                sx={{ p: 0, mt: '1px', '& svg': { fontSize: 20 } }}
              />
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <Box
                  component="span"
                  id={titleId}
                  sx={{ fontSize: 14, fontWeight: 600, lineHeight: '20px' }}
                >
                  {roleName(t, role)}
                </Box>
                <Box
                  component="span"
                  id={`${titleId}-description`}
                  sx={{
                    fontSize: 13,
                    lineHeight: '18px',
                    color: disabled ? 'text.disabled' : 'text.secondary',
                  }}
                >
                  {t.admin.users.roleDescription[role]}
                </Box>
              </Box>
            </Box>
          );
        })}
      </RadioGroup>
      {error && (
        <FormHelperText
          id={errorId}
          sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 2 }}
        >
          <ErrorOutlineOutlined sx={{ fontSize: 16 }} />
          {error}
        </FormHelperText>
      )}
      {hint && (
        <FormHelperText id={hintId} error={false} sx={{ mt: 2 }}>
          {hint}
        </FormHelperText>
      )}
    </FormControl>
  );
}
