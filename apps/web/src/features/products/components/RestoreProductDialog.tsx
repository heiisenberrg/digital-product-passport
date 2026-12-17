'use client';

import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useEffect, useId, useRef, useState } from 'react';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { ApiText } from '@/components/feedback/ApiText';
import { useToast } from '@/components/feedback/Toaster';
import { useLocale, useMessages } from '@/i18n/I18nProvider';
import type { Messages } from '@/i18n/messages';
import { ApiError } from '@/lib/api/client';
import { type ProductSummary, useRestoreProduct } from '../api';

interface RestoreProductDialogProps {
  open: boolean;
  onClose: () => void;
  /** A deleted product, from the Deleted list or a withdrawn passport's row. */
  product: Pick<ProductSummary, 'id' | 'name' | 'status' | 'passport'>;
  /** After it is back, e.g. go to the product list, where it is now on top. */
  onRestored?: () => void;
}

/**
 * "Restore Fjord Fleece Mid Layer?": says what comes back with it. When the
 * API refuses (a live product took its SKU and serial number meanwhile), the
 * dialog says why and offers only OK. Administrators only.
 */
export function RestoreProductDialog({
  open,
  onClose,
  product,
  onRestored,
}: RestoreProductDialogProps) {
  const toast = useToast();
  const restore = useRestoreProduct();
  const descriptionId = useId();
  const t = useMessages();
  const words = t.catalogue.restoreDialog;
  const locale = useLocale();
  const [refusal, setRefusal] = useState<string | null>(null);
  // The button that was pressed is gone once refused: OK takes the focus.
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (refusal) ok.current?.focus();
  }, [refusal]);

  const confirm = () =>
    restore.mutate(product.id, {
      onSuccess: () => {
        toast.success(words.done(product.name));
        onClose();
        onRestored?.();
      },
      onError: (error) => {
        if (error instanceof ApiError && error.status === 409) {
          setRefusal(error.body.detail ?? error.body.title);
        } else {
          toast.error(error);
        }
      },
    });

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      role="alertdialog"
      title={words.title(product.name)}
      describedBy={descriptionId}
      maxWidth={520}
      top={120}
      busy={restore.isPending}
      actions={
        refusal ? (
          <Button ref={ok} color="inverse" onClick={onClose}>
            {words.ok}
          </Button>
        ) : (
          <>
            <Button
              variant="outlined"
              color="inherit"
              onClick={onClose}
              disabled={restore.isPending}
              autoFocus
            >
              {t.common.cancel}
            </Button>
            <Button
              color="inverse"
              onClick={confirm}
              loading={restore.isPending}
            >
              {words.confirm}
            </Button>
          </>
        )
      }
    >
      {refusal ? (
        <Box sx={{ px: 6, pt: 3, pb: 5 }}>
          <Alert
            id={descriptionId}
            severity="error"
            sx={{ fontSize: 15, lineHeight: '22px' }}
          >
            {/* The API's reason is English. In English it carries on the
                sentence; in Italian it sits under an Italian heading. */}
            {locale === 'en' ? (
              <>
                {words.cantRestore}: {lowerFirst(refusal)}
              </>
            ) : (
              <>
                <AlertTitle>{words.cantRestore}</AlertTitle>
                <ApiText>{refusal}</ApiText>
              </>
            )}
          </Alert>
        </Box>
      ) : (
        <Typography
          id={descriptionId}
          sx={{
            px: 6,
            pt: 3,
            pb: 5,
            fontSize: 15,
            lineHeight: '24px',
            color: 'dpp.textBody',
          }}
        >
          {whatComesBack(product, words)}
        </Typography>
      )}
    </AppDialog>
  );
}

function whatComesBack(
  { status, passport }: RestoreProductDialogProps['product'],
  words: Messages['catalogue']['restoreDialog'],
): string {
  if (!passport) return words.neverPublished;
  if (status === 'PUBLISHED') return words.asItWas(passport.version);
  // Unpublished before it was deleted: the passport stays offline.
  return words.staysWithdrawn;
}

/** "Another product …" → "another product …", to follow "Can’t restore:". */
function lowerFirst(sentence: string): string {
  return sentence.charAt(0).toLowerCase() + sentence.slice(1);
}
