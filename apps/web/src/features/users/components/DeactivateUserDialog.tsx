'use client';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { useToast } from '@/components/feedback/Toaster';
import { useMessages } from '@/i18n/I18nProvider';
import { type User, useUpdateUser } from '../api';

interface DeactivateUserDialogProps {
  open: boolean;
  onClose: () => void;
  user: User;
}

/** "Deactivate Marco Bianchi?" Every request checks the user, so they're out at once. */
export function DeactivateUserDialog({
  open,
  onClose,
  user,
}: DeactivateUserDialogProps) {
  const t = useMessages();
  const words = t.admin.users;
  const toast = useToast();
  const update = useUpdateUser();
  const descriptionId = useId();

  const confirm = () =>
    update.mutate(
      { id: user.id, isActive: false },
      {
        onSuccess: () => {
          toast.success(words.deactivateDialog.done(user.name));
          onClose();
        },
        onError: (error) => toast.error(error),
      },
    );

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      role="alertdialog"
      title={words.deactivateDialog.title(user.name)}
      describedBy={descriptionId}
      maxWidth={480}
      busy={update.isPending}
      // An alertdialog opens on its least destructive choice: Cancel.
      actions={
        <>
          <Button
            variant="outlined"
            color="inherit"
            onClick={onClose}
            disabled={update.isPending}
            autoFocus
          >
            {t.common.cancel}
          </Button>
          <Button color="error" onClick={confirm} loading={update.isPending}>
            {words.deactivate}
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
        {words.deactivateDialog.body}
      </Typography>
    </AppDialog>
  );
}

interface CantDeactivateDialogProps {
  open: boolean;
  onClose: () => void;
  user: User;
  /** Why: the last active administrator, or your own account. */
  reason: string;
}

/** "Can’t deactivate Elena Rossi": the rule, and OK. */
export function CantDeactivateDialog({
  open,
  onClose,
  user,
  reason,
}: CantDeactivateDialogProps) {
  const t = useMessages();
  const descriptionId = useId();
  return (
    <AppDialog
      open={open}
      onClose={onClose}
      role="alertdialog"
      title={t.admin.users.deactivateDialog.cantTitle(user.name)}
      describedBy={descriptionId}
      maxWidth={480}
      actions={
        <Button color="inverse" onClick={onClose} autoFocus>
          {t.admin.users.deactivateDialog.ok}
        </Button>
      }
    >
      <Box sx={{ px: 6, pt: 3, pb: 5 }}>
        <Alert
          id={descriptionId}
          severity="error"
          sx={{ fontSize: 15, lineHeight: '22px' }}
        >
          {reason}
        </Alert>
      </Box>
    </AppDialog>
  );
}
