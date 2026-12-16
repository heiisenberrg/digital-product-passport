'use client';

import CheckOutlined from '@mui/icons-material/CheckOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import { useEffect, useState } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { useMessages } from '@/i18n/I18nProvider';

interface CopyButtonProps {
  value: string;
  /** What it copies, e.g. "Copy reference". */
  label: string;
  /** 36 by default; 28 inside a toast. */
  size?: number;
}

/**
 * Copies `value` to the clipboard, shows a tick for two seconds and says
 * "Copied" to screen readers.
 */
export function CopyButton({ value, label, size = 36 }: CopyButtonProps) {
  const t = useMessages();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // No clipboard (an http page, or permission refused): the value stays on
      // screen and can be selected by hand.
    }
  };

  return (
    <>
      <IconButton
        aria-label={copied ? t.common.copied : label}
        onClick={copy}
        sx={{
          width: size,
          height: size,
          color: 'inherit',
          '& .MuiSvgIcon-root': { fontSize: 16 },
        }}
      >
        {copied ? <CheckOutlined /> : <ContentCopyOutlined />}
      </IconButton>
      <Box component="span" role="status" sx={visuallyHidden}>
        {copied ? t.common.copied : ''}
      </Box>
    </>
  );
}
