'use client';

import CheckOutlined from '@mui/icons-material/CheckOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocale, useMessages } from '@/i18n/I18nProvider';
import { ApiError } from '@/lib/api/error';
import { CopyButton } from './CopyButton';
import { errorMessage } from './error-message';

type ToastContent =
  | { kind: 'success'; message: string }
  // The cause is kept and worded when shown, so an open toast follows a
  // language switch.
  | { kind: 'error'; cause: unknown; title?: string; reference?: string }
  | { kind: 'retry'; message: string; onRetry: () => void };
type Toast = ToastContent & { id: number };

interface ToastApi {
  /** "Changes saved": dark, disappears after 4 seconds. */
  success(message: string): void;
  /**
   * A failure: stays until dismissed and shows the API's request id as a
   * copyable reference. Without a title, a duplicate, a conflict or a missing
   * record shows the API's own sentence; anything else says to try again
   * (errorMessage).
   */
  error(cause: unknown, title?: string): void;
  /**
   * A failure worth another go, with Try again: "Couldn’t create the PDF.
   * Try again." Dark like a success, and stays until used or dismissed.
   */
  retry(message: string, onRetry: () => void): void;
}

const ToastContext = createContext<ToastApi | null>(null);

const SUCCESS_MS = 4000;

/** Toasts stacked at the top right, newest first. Wraps the whole app. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const api = useMemo<ToastApi>(() => {
    const push = (toast: ToastContent) => {
      const id = ++nextId.current;
      setToasts((current) => [{ ...toast, id }, ...current]);
    };
    return {
      success: (message) => push({ kind: 'success', message }),
      error: (cause, title) =>
        push({
          kind: 'error',
          cause,
          title,
          reference:
            cause instanceof ApiError && cause.body.requestId
              ? cause.body.requestId
              : undefined,
        }),
      retry: (message, onRetry) => push({ kind: 'retry', message, onRetry }),
    };
  }, []);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <Box
        sx={{
          position: 'fixed',
          top: 24,
          right: 24,
          zIndex: 'snackbar',
          width: 380,
          maxWidth: 'calc(100% - 48px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
        }}
      >
        {toasts.map((toast) =>
          toast.kind === 'success' ? (
            <SuccessToast key={toast.id} toast={toast} onDismiss={dismiss} />
          ) : toast.kind === 'retry' ? (
            <RetryToast key={toast.id} toast={toast} onDismiss={dismiss} />
          ) : (
            <ErrorToast key={toast.id} toast={toast} onDismiss={dismiss} />
          ),
        )}
      </Box>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast() needs a <ToastProvider> above it.');
  return api;
}

const DISMISS = { width: 32, height: 32, borderRadius: '6px', flex: 'none' };

function SuccessToast({
  toast,
  onDismiss,
}: {
  toast: Extract<Toast, { kind: 'success' }>;
  onDismiss: (id: number) => void;
}) {
  const t = useMessages();
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), SUCCESS_MS);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  return (
    <Box
      role="status"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 2.5,
        py: 2,
        pl: 4,
        pr: 2,
        borderRadius: '10px',
        bgcolor: 'inverse.main',
        color: 'inverse.contrastText',
        fontSize: 14,
        fontWeight: 500,
      }}
    >
      <CheckOutlined sx={{ fontSize: 18 }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>{toast.message}</Box>
      <IconButton
        aria-label={t.shell.dismiss}
        onClick={() => onDismiss(toast.id)}
        sx={{
          ...DISMISS,
          color: 'inherit',
          '& .MuiSvgIcon-root': { fontSize: 20 },
          '&:hover': { bgcolor: 'transparent', color: 'inherit', opacity: 0.8 },
        }}
      >
        <CloseOutlined />
      </IconButton>
    </Box>
  );
}

/** The design's error toast with Try again: dark, a red mark, the action inline. */
function RetryToast({
  toast,
  onDismiss,
}: {
  toast: Extract<Toast, { kind: 'retry' }>;
  onDismiss: (id: number) => void;
}) {
  const t = useMessages();
  return (
    <Box
      role="alert"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 3,
        py: 2,
        pl: 4,
        pr: 2,
        borderRadius: '10px',
        bgcolor: 'inverse.main',
        color: 'inverse.contrastText',
        fontSize: 14,
        fontWeight: 500,
      }}
    >
      <ErrorOutlineOutlined
        aria-hidden
        sx={{ fontSize: 16, color: 'dpp.chartHighlight' }}
      />
      <Box sx={{ flex: 1, minWidth: 0 }}>{toast.message}</Box>
      <Box
        component="button"
        type="button"
        onClick={() => {
          onDismiss(toast.id);
          toast.onRetry();
        }}
        sx={{
          flex: 'none',
          height: 36,
          px: 3,
          borderRadius: '8px',
          // From the text colour, so it shows on the dark toast and the light one.
          border: '1px solid color-mix(in srgb, currentColor 30%, transparent)',
          bgcolor: 'transparent',
          color: 'inherit',
          font: 'inherit',
          fontSize: 13,
          fontWeight: 600,
          cursor: 'pointer',
          '&:hover': {
            bgcolor: 'color-mix(in srgb, currentColor 10%, transparent)',
          },
        }}
      >
        {t.common.retry}
      </Box>
      <IconButton
        aria-label={t.shell.dismiss}
        onClick={() => onDismiss(toast.id)}
        sx={{
          ...DISMISS,
          color: 'inherit',
          '& .MuiSvgIcon-root': { fontSize: 20 },
          '&:hover': { bgcolor: 'transparent', color: 'inherit', opacity: 0.8 },
        }}
      >
        <CloseOutlined />
      </IconButton>
    </Box>
  );
}

function ErrorToast({
  toast,
  onDismiss,
}: {
  toast: Extract<Toast, { kind: 'error' }>;
  onDismiss: (id: number) => void;
}) {
  const t = useMessages();
  const locale = useLocale();
  const { title, detail } =
    toast.title === undefined
      ? errorMessage(toast.cause, locale)
      : { title: toast.title, detail: undefined };
  return (
    <Box
      role="alert"
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 2.5,
        py: 3.5,
        pl: 4,
        pr: 2,
        borderRadius: '10px',
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'dpp.errorBorder',
        fontSize: 14,
      }}
    >
      <ErrorOutlineOutlined
        sx={{ fontSize: 16, mt: '2px', color: 'error.main' }}
      />
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
        }}
      >
        <Box sx={{ fontWeight: 600 }}>{title}</Box>
        {detail && (
          // The API's sentence, in English under an Italian heading.
          <Box lang="en">{detail}</Box>
        )}
        {toast.reference && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              fontSize: 12,
              color: 'text.secondary',
            }}
          >
            {t.shell.reference.label}
            <Typography
              variant="mono"
              sx={{ fontSize: 12, color: 'text.primary', userSelect: 'all' }}
            >
              {toast.reference}
            </Typography>
            <CopyButton
              value={toast.reference}
              label={t.shell.reference.copy}
              size={28}
            />
          </Box>
        )}
      </Box>
      <IconButton
        aria-label={t.shell.dismiss}
        onClick={() => onDismiss(toast.id)}
        sx={{ ...DISMISS, mt: '-6px', '& .MuiSvgIcon-root': { fontSize: 20 } }}
      >
        <CloseOutlined />
      </IconButton>
    </Box>
  );
}
