'use client';

import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import type { UserRole } from '@/features/auth/session';

const OPTIONS: { role: UserRole; title: string; description: string }[] = [
  {
    role: 'ADMIN',
    title: 'Administrator',
    description:
      'Everything, including users, organization settings, categories and deleting products.',
  },
  {
    role: 'EDITOR',
    title: 'Editor',
    description: 'Create, edit and publish products. Read analytics.',
  },
];

interface RoleFieldProps {
  /** Prefix for the field's ids (from useId). Each radio is `${id}-${role}-input`. */
  id: string;
  value: UserRole;
  onChange: (role: UserRole) => void;
  /** This role can't be chosen (Editor, for the last active administrator). */
  lockedOut?: UserRole;
  /** Red, under the cards: why a role can't be chosen, or the server's refusal. */
  error?: string;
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
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  return (
    <FormControl component="fieldset" error={Boolean(error)}>
      <FormLabel component="legend" sx={{ mb: 2 }}>
        Role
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
        {OPTIONS.map((option) => {
          const checked = option.role === value;
          const disabled = option.role === lockedOut;
          const titleId = `${id}-${option.role}`;
          return (
            <Box
              key={option.role}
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
                value={option.role}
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
                  {option.title}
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
                  {option.description}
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
