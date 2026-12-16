'use client';

import Box from '@mui/material/Box';
import type { ReactNode } from 'react';
import { useMessages } from '@/i18n/I18nProvider';

/** The marks' rounded highlight. */
export const MARK_SHAPE = { borderRadius: '3px', px: 0.5 } as const;

/** Added text is blue; removed text is red. */
export const MARKS = {
  added: { bgcolor: 'dpp.blueTint', color: 'dpp.blueTintText' },
  removed: { bgcolor: 'dpp.errorTint', color: 'dpp.errorStrong' },
} as const;

/** Off screen: what a screen reader says before a marked change. */
const SPOKEN = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const;

/**
 * Added text (blue) or removed text (red, struck through), as <ins> and
 * <del>, each announced as such: colour alone doesn't say which is which.
 * Used where versions are compared and in the audit log's changed fields.
 */
export function ChangeMark({
  change,
  children,
}: {
  change: 'added' | 'removed';
  children: ReactNode;
}) {
  const t = useMessages();
  return (
    <Box
      component={change === 'added' ? 'ins' : 'del'}
      sx={{
        ...MARKS[change],
        ...MARK_SHAPE,
        textDecoration: change === 'added' ? 'none' : 'line-through',
        '&::before': {
          // A CSS string: the words in double quotes.
          content: `"${t.shell.changes[change]}"`,
          ...SPOKEN,
        },
      }}
    >
      {children}
    </Box>
  );
}
