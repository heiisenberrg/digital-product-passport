'use client';

import CloseOutlined from '@mui/icons-material/CloseOutlined';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { type FormEvent, type ReactNode, useRef } from 'react';
import { useMessages } from '@/i18n/I18nProvider';

interface AppDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Under the title, e.g. the product of the QR dialog: "Arctic Trail Shell Jacket · NVK-JKT-2041". */
  subtitle?: string;
  /** Before the title, e.g. the red bin of "Delete Arctic Trail Shell Jacket?". */
  icon?: ReactNode;
  /** `alertdialog` for confirmations ("Archive Footwear?"). */
  role?: 'dialog' | 'alertdialog';
  /** The design's widths: 480 confirmations, 500 category dialogs, 520 forms. */
  maxWidth?: number;
  /** Distance from the top of the screen: 80, 96 or 120. */
  top?: number;
  /** The id of the text that explains the dialog. */
  describedBy?: string;
  /** Makes the dialog a form, so Enter submits it. */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  /** While saving: Esc, the backdrop and Close don't close it. */
  busy?: boolean;
  /** The footer buttons: Cancel first, the confirming one last. */
  actions: ReactNode;
  children: ReactNode;
}

/**
 * The design's dialog: near the top of the screen, a title with a Close
 * button, the content, and a grey footer for the buttons.
 */
export function AppDialog({
  open,
  onClose,
  title,
  subtitle,
  icon,
  role = 'dialog',
  maxWidth = 520,
  top = 80,
  describedBy,
  onSubmit,
  busy = false,
  actions,
  children,
}: AppDialogProps) {
  const t = useMessages();
  const rootRef = useRef<HTMLDivElement>(null);
  const close = () => {
    if (!busy) onClose();
  };

  // MUI gives focus back to the button that opened the dialog. When that
  // button is gone (archiving moves its row away), focus would be left on
  // the page itself, so it goes to the page's heading instead.
  const settleFocus = () => {
    const focused = document.activeElement;
    const stranded =
      !focused ||
      focused === document.body ||
      Boolean(rootRef.current?.contains(focused));
    // Pages Next keeps after you leave them are still in <main>, hidden.
    const heading = [...document.querySelectorAll<HTMLElement>('main h1')].find(
      (h1) => h1.getClientRects().length > 0,
    );
    if (!stranded || !heading) return;
    heading.tabIndex = -1;
    heading.focus();
  };

  const content = (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 4,
          p: '12px 12px 0 24px',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
          {icon}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, pt: 2 }}>
            <DialogTitle sx={{ p: 0 }}>{title}</DialogTitle>
            {subtitle && (
              <Typography
                sx={{
                  fontSize: 14,
                  lineHeight: '20px',
                  color: 'text.secondary',
                }}
              >
                {subtitle}
              </Typography>
            )}
          </Box>
        </Box>
        <IconButton
          size="large"
          aria-label={t.common.close}
          onClick={close}
          disabled={busy}
        >
          <CloseOutlined />
        </IconButton>
      </Box>
      {children}
      <DialogActions>{actions}</DialogActions>
    </>
  );

  return (
    <Dialog
      ref={rootRef}
      open={open}
      onClose={close}
      role={role}
      aria-describedby={describedBy}
      maxWidth={false}
      sx={{ '& .MuiDialog-container': { pt: `${top}px` } }}
      slotProps={{
        paper: { sx: { maxWidth } },
        transition: { onExited: settleFocus },
      }}
    >
      {onSubmit ? (
        <Box
          component="form"
          noValidate
          onSubmit={onSubmit}
          sx={{ display: 'contents' }}
        >
          {content}
        </Box>
      ) : (
        content
      )}
    </Dialog>
  );
}
