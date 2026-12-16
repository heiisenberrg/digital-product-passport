'use client';

import CloseOutlined from '@mui/icons-material/CloseOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import type { SxProps, Theme } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import { useForkRef } from '@mui/material/utils';
import {
  type InputHTMLAttributes,
  type KeyboardEvent,
  type Ref,
  useRef,
} from 'react';
import { useMessages } from '@/i18n/I18nProvider';

interface SearchFieldProps {
  /** Its name for screen readers: "Search products". */
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  /** More attributes for the input: a combobox's ARIA. */
  inputProps?: InputHTMLAttributes<HTMLInputElement> & Record<string, unknown>;
  inputRef?: Ref<HTMLInputElement>;
  sx?: SxProps<Theme>;
}

/** A search box: a magnifier, the text, and a button that clears it. */
export function SearchField({
  label,
  value,
  onChange,
  placeholder,
  onKeyDown,
  inputProps,
  inputRef,
  sx,
}: SearchFieldProps) {
  const t = useMessages();
  const own = useRef<HTMLInputElement>(null);
  const ref = useForkRef(own, inputRef);
  return (
    <TextField
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      inputRef={ref}
      autoComplete="off"
      sx={[
        {
          // The browser's own clear button would duplicate ours.
          '& input::-webkit-search-cancel-button': { display: 'none' },
          '& .MuiOutlinedInput-input': { pl: 0, fontSize: 15 },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      slotProps={{
        htmlInput: { 'aria-label': label, ...inputProps },
        input: {
          startAdornment: (
            <InputAdornment position="start" sx={{ mr: 2 }}>
              <SearchOutlined sx={{ fontSize: 20, color: 'text.secondary' }} />
            </InputAdornment>
          ),
          endAdornment: value ? (
            <InputAdornment position="end">
              <IconButton
                aria-label={t.shell.clearSearch}
                edge="end"
                onClick={() => {
                  onChange('');
                  own.current?.focus();
                }}
              >
                <CloseOutlined sx={{ fontSize: 18 }} />
              </IconButton>
            </InputAdornment>
          ) : undefined,
        },
      }}
    />
  );
}
