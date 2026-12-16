'use client';

import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { useToast } from '@/components/feedback/Toaster';
import { type PassportBrief, useUnpublish } from '../api';

interface UnpublishDialogProps {
  open: boolean;
  onClose: () => void;
  product: { id: string; name: string };
  /** Its passport, while active. */
  passport: Pick<PassportBrief, 'version'>;
}

/**
 * "Unpublish Hemsedal Ski Gloves?": what happens to the public passport, and
 * that publishing again brings it back as the next version. Administrators only.
 */
export function UnpublishDialog({
  open,
  onClose,
  product,
  passport,
}: UnpublishDialogProps) {
  const toast = useToast();
  const unpublish = useUnpublish(product.id);
  const descriptionId = useId();

  const confirm = () =>
    unpublish.mutate(undefined, {
      onSuccess: () => {
        toast.success(`Unpublished “${product.name}”.`);
        onClose();
      },
      onError: (error) => toast.error(error),
    });

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      role="alertdialog"
      title={`Unpublish ${product.name}?`}
      describedBy={descriptionId}
      maxWidth={540}
      top={110}
      busy={unpublish.isPending}
      // An alertdialog opens on its least destructive choice: Cancel.
      actions={
        <>
          <Button
            variant="outlined"
            color="inherit"
            onClick={onClose}
            disabled={unpublish.isPending}
            autoFocus
          >
            Cancel
          </Button>
          <Button color="error" onClick={confirm} loading={unpublish.isPending}>
            Unpublish
          </Button>
        </>
      }
    >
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
        Its public passport is withdrawn: the QR code and link show ‘This
        passport is no longer available’. The product stays as a draft and keeps
        its passport ID and QR code. Publishing again makes the passport active
        as version {passport.version + 1}.
      </Typography>
    </AppDialog>
  );
}
