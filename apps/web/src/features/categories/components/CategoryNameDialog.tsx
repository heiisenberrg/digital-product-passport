'use client';

import Button from '@mui/material/Button';
import DialogContent from '@mui/material/DialogContent';
import OutlinedInput from '@mui/material/OutlinedInput';
import { type FormEvent, useState } from 'react';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { describedBy, FormField } from '@/components/form/FormField';
import { apiFieldError } from '@/components/feedback/ApiText';
import { useToast } from '@/components/feedback/Toaster';
import { useMessages } from '@/i18n/I18nProvider';
import { ApiError } from '@/lib/api/client';
import { type Category, useSaveCategory } from '../api';

interface CategoryNameDialogProps {
  open: boolean;
  onClose: () => void;
  /** Renames this category; without it, the dialog adds one. */
  category?: Category;
}

/** "Add category" and "Rename category": one name field. */
export function CategoryNameDialog({
  open,
  onClose,
  category,
}: CategoryNameDialogProps) {
  const t = useMessages();
  const words = t.admin.categories;
  const toast = useToast();
  const save = useSaveCategory();
  const [name, setName] = useState(category?.name ?? '');
  const [emptyError, setEmptyError] = useState(false);

  const nameError = emptyError
    ? words.nameDialog.enterName
    : save.error instanceof ApiError
      ? apiFieldError(save.error, 'name')
      : undefined;
  const hint = category
    ? words.nameDialog.currently(category.name)
    : words.nameDialog.pickerHint;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setEmptyError(true);
      return;
    }
    save.mutate(
      { id: category?.id, name },
      {
        onSuccess: (saved) => {
          toast.success(
            category
              ? words.nameDialog.renamed(saved.name)
              : words.nameDialog.added(saved.name),
          );
          onClose();
        },
        onError: (error) => {
          // A taken or invalid name shows under the field; anything else is a toast.
          if (!(error instanceof ApiError && error.fieldError('name'))) {
            toast.error(error);
          }
        },
      },
    );
  };

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title={category ? words.nameDialog.renameTitle : words.add}
      maxWidth={500}
      top={120}
      onSubmit={submit}
      busy={save.isPending}
      actions={
        <>
          <Button
            variant="outlined"
            color="inherit"
            onClick={onClose}
            disabled={save.isPending}
          >
            {t.common.cancel}
          </Button>
          <Button type="submit" loading={save.isPending}>
            {category ? t.common.save : words.add}
          </Button>
        </>
      }
    >
      <DialogContent>
        <FormField
          id="category-name"
          label={t.admin.name}
          error={nameError}
          hint={hint}
        >
          <OutlinedInput
            id="category-name"
            autoFocus
            value={name}
            placeholder={words.nameDialog.placeholder}
            onChange={(event) => {
              setName(event.target.value);
              setEmptyError(false);
              save.reset();
            }}
            inputProps={{
              maxLength: 60,
              'aria-describedby': describedBy('category-name', nameError, hint),
            }}
          />
        </FormField>
      </DialogContent>
    </AppDialog>
  );
}
