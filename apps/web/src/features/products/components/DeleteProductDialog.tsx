'use client';

import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { useToast } from '@/components/feedback/Toaster';
import { useMessages } from '@/i18n/I18nProvider';
import { type ProductSummary, useDeleteProduct } from '../api';

interface DeleteProductDialogProps {
  open: boolean;
  onClose: () => void;
  product: Pick<ProductSummary, 'id' | 'name' | 'status'>;
  /** After the product is gone, e.g. leave its editor. */
  onDeleted?: () => void;
}

/** "Delete Arctic Trail Shell Jacket?": administrators only. */
export function DeleteProductDialog({
  open,
  onClose,
  product,
  onDeleted,
}: DeleteProductDialogProps) {
  const toast = useToast();
  const remove = useDeleteProduct();
  const descriptionId = useId();
  const t = useMessages();
  const words = t.catalogue.deleteDialog;

  const confirm = () =>
    remove.mutate(product.id, {
      onSuccess: () => {
        toast.success(words.done(product.name));
        onClose();
        onDeleted?.();
      },
      onError: (error) => toast.error(error),
    });

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      role="alertdialog"
      title={words.title(product.name)}
      icon={<DangerIcon />}
      describedBy={descriptionId}
      top={120}
      busy={remove.isPending}
      // An alertdialog opens on its least destructive choice: Cancel.
      actions={
        <>
          <Button
            variant="outlined"
            color="inherit"
            onClick={onClose}
            disabled={remove.isPending}
            autoFocus
          >
            {t.common.cancel}
          </Button>
          <Button
            color="error"
            startIcon={<DeleteOutlined />}
            onClick={confirm}
            loading={remove.isPending}
          >
            {words.confirm}
          </Button>
        </>
      }
    >
      <Typography
        id={descriptionId}
        sx={{
          // Lines up with the title, past the icon.
          pl: '84px',
          pr: 6,
          pt: 1,
          pb: 5,
          fontSize: 15,
          lineHeight: '24px',
          color: 'dpp.textBody',
        }}
      >
        {product.status === 'PUBLISHED' ? words.published : words.draft}{' '}
        {words.cantUndo}
      </Typography>
    </AppDialog>
  );
}

function DangerIcon() {
  return (
    <Box
      aria-hidden
      sx={{
        width: 44,
        height: 44,
        flex: 'none',
        borderRadius: '22px',
        bgcolor: 'dpp.errorTint',
        color: 'error.main',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <DeleteOutlined />
    </Box>
  );
}
