'use client';

import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { useToast } from '@/components/feedback/Toaster';
import { useMessages } from '@/i18n/I18nProvider';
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
  const t = useMessages();
  const words = t.publishing.unpublishDialog;
  const toast = useToast();
  const unpublish = useUnpublish(product.id);
  const descriptionId = useId();

  const confirm = () =>
    unpublish.mutate(undefined, {
      onSuccess: () => {
        toast.success(words.done(product.name));
        onClose();
      },
      // A 404 or 409 comes with the API's own sentence ("Only a published
      // product can be unpublished."): the toast words it as it does any.
      onError: (error) => toast.error(error),
    });

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      role="alertdialog"
      title={words.title(product.name)}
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
            {t.common.cancel}
          </Button>
          <Button color="error" onClick={confirm} loading={unpublish.isPending}>
            {words.confirm}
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
        {words.body(passport.version + 1)}
      </Typography>
    </AppDialog>
  );
}
