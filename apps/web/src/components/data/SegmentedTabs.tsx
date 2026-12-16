'use client';

import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { type KeyboardEvent, useRef } from 'react';
import { useFormats } from '@/i18n/I18nProvider';

export interface SegmentedTab<T extends string> {
  value: T;
  label: string;
  /** Shown after the label: "Active 31". */
  count?: number;
}

interface SegmentedTabsProps<T extends string> {
  /** Its name for screen readers: "Filter passports". */
  label: string;
  tabs: readonly SegmentedTab<T>[];
  value: T;
  onChange: (value: T) => void;
  /** The id of what the tabs filter, for aria-controls. */
  controls?: string;
}

/**
 * Tabs on a grey track that filter what's below them: "All 33 · Active 31 ·
 * Withdrawn 2". One tab stop; ← → (and Home, End) move between the tabs and
 * choose as they go.
 */
export function SegmentedTabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
  controls,
}: SegmentedTabsProps<T>) {
  const fmt = useFormats();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const last = tabs.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    buttons.current[next]?.focus();
    onChange(tabs[next].value);
  };

  return (
    <Box
      role="tablist"
      aria-label={label}
      sx={{
        display: 'inline-flex',
        gap: 2,
        p: 1,
        borderRadius: '10px',
        bgcolor: 'dpp.neutral',
      }}
    >
      {tabs.map((tab, index) => {
        const selected = tab.value === value;
        return (
          <ButtonBase
            key={tab.value}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            role="tab"
            aria-selected={selected}
            aria-controls={controls}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            sx={{
              height: 40,
              px: 3.5,
              borderRadius: '8px',
              fontSize: 14,
              fontWeight: selected ? 600 : 500,
              color: selected ? 'text.primary' : 'dpp.textBody',
              bgcolor: selected ? 'background.paper' : 'transparent',
              '&.Mui-focusVisible': {
                outline: '2px solid',
                outlineColor: 'text.primary',
                outlineOffset: 2,
              },
            }}
          >
            {tab.label}
            {tab.count !== undefined && ` ${fmt.number(tab.count)}`}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
