'use client';

import { useId } from 'react';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { useToast } from '@/components/feedback/Toaster';
import { useMessages } from '@/i18n/I18nProvider';
import { type Category, useArchiveCategory } from '../api';

interface ArchiveCategoryDialogProps {
  open: boolean;
  onClose: () => void;
  category: Category;
}

/** "Archive Footwear?": allowed even when products use it; they keep it. */
export function ArchiveCategoryDialog({
  open,
  onClose,
  category,
}: ArchiveCategoryDialogProps) {
  const t = useMessages();
  const words = t.admin.categories;
  const toast = useToast();
  const archive = useArchiveCategory();
  const descriptionId = useId();

  const confirm = () =>
    archive.mutate(category.id, {
      onSuccess: () => {
        toast.success(words.archiveDialog.done(category.name));
        onClose();
      },
      onError: (error) => toast.error(error),
    });

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      role="alertdialog"
      title={words.archiveDialog.title(category.name)}
      describedBy={descriptionId}
      maxWidth={500}
      top={120}
      busy={archive.isPending}
      // An alertdialog opens on its least destructive choice: Cancel.
      actions={
        <>
          <Button
            variant="outlined"
            color="inherit"
            onClick={onClose}
            disabled={archive.isPending}
            autoFocus
          >
            {t.common.cancel}
          </Button>
          <Button color="inverse" onClick={confirm} loading={archive.isPending}>
            {words.archive}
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
        {words.archiveDialog.body}
      </Typography>
    </AppDialog>
  );
}
