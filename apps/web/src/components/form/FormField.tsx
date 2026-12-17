import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import type { ReactNode } from 'react';

interface FormFieldProps {
  /** The input's id: the label points at it, and the messages are `${id}-error` / `${id}-hint`. */
  id: string;
  /** Usually text; can carry a tag such as "Needed to publish". */
  label: ReactNode;
  /**
   * Shown under the input in red, announced, and turns the input's border
   * red. The API's own message comes as <ApiText>.
   */
  error?: ReactNode;
  /** Grey help under the input; can hold a link. */
  hint?: ReactNode;
  required?: boolean;
  /** Space between label, input and messages, in theme units (4px). The design uses 6px, 8px on sign-in. */
  gap?: number;
  /** The input. Give it `aria-describedby={describedBy(id, error, hint)}`. */
  children: ReactNode;
}

/** The ids of a field's messages, for the input's aria-describedby. */
export function describedBy(id: string, error?: ReactNode, hint?: ReactNode) {
  return (
    [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') ||
    undefined
  );
}

/**
 * A label above an input, then its error and hint (the design's `.fld`). MUI's
 * FormControl passes the error state down, so the input draws its 2px red border.
 */
export function FormField({
  id,
  label,
  error,
  hint,
  required,
  gap = 1.5,
  children,
}: FormFieldProps) {
  return (
    <FormControl
      error={Boolean(error)}
      required={required}
      fullWidth
      sx={{ gap }}
    >
      <FormLabel htmlFor={id}>{label}</FormLabel>
      {children}
      {error && (
        <FormHelperText
          id={`${id}-error`}
          role="alert"
          sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}
        >
          <ErrorOutlineOutlined sx={{ fontSize: 16 }} />
          {error}
        </FormHelperText>
      )}
      {hint && (
        // A hint stays grey when the field is in error: only the error is red.
        <FormHelperText id={`${id}-hint`} error={false}>
          {hint}
        </FormHelperText>
      )}
    </FormControl>
  );
}
