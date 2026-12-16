'use client';

import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import DialogContent from '@mui/material/DialogContent';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import OutlinedInput from '@mui/material/OutlinedInput';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  type ChangeEvent,
  type FormEvent,
  useId,
  useRef,
  useState,
} from 'react';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { useToast } from '@/components/feedback/Toaster';
import { describedBy, FormField } from '@/components/form/FormField';
import { DropZone } from '@/components/upload/DropZone';
import { ApiError } from '@/lib/api/client';
import { fileError, isCancelled, PDF_RULE } from '@/lib/files/file-rules';
import { formatFileSize } from '@/lib/format/number';
import {
  type Certification,
  type CertificationInput,
  useSaveCertification,
} from '../api';

/** The API's limits (certifications.schemas.ts). */
const TEXT_MAX = 200;
const EXPIRY_BEFORE_ISSUE = 'The expiry date must be after the issue date.';

type Field = 'name' | 'issuingAuthority' | 'issueDate' | 'expiryDate' | 'file';
type Values = Omit<CertificationInput, 'file'>;
type Errors = Partial<Record<Field, string>>;

/** In the order they appear, for moving focus to the first error. */
const FIELDS: readonly Field[] = [
  'name',
  'issuingAuthority',
  'issueDate',
  'expiryDate',
  'file',
];

interface CertificationDialogProps {
  open: boolean;
  onClose: () => void;
  productId: string;
  /** Edits this certification; without it, the dialog adds one. */
  certification?: Certification;
}

/** "Add certification" and "Edit certification": four fields and the PDF. */
export function CertificationDialog({
  open,
  onClose,
  productId,
  certification,
}: CertificationDialogProps) {
  const toast = useToast();
  const save = useSaveCertification(productId);
  const uid = useId();
  /** Ends the upload when Cancel is pressed beside its progress. */
  const uploadControl = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState(0);
  const [values, setValues] = useState<Values>({
    name: certification?.name ?? '',
    issuingAuthority: certification?.issuingAuthority ?? '',
    issueDate: certification?.issueDate ?? '',
    expiryDate: certification?.expiryDate ?? '',
  });
  const [file, setFile] = useState<File | null>(null);
  /** A chosen file that can't be used, and why. */
  const [refused, setRefused] = useState<{
    file: File;
    reason: string;
  } | null>(null);
  /** Required fields show their errors after the first try to save. */
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});

  const ids: Record<Field, string> = {
    name: `${uid}-name`,
    issuingAuthority: `${uid}-authority`,
    issueDate: `${uid}-issue`,
    expiryDate: `${uid}-expiry`,
    file: `${uid}-file`,
  };
  const fileLabelId = `${uid}-file-label`;

  // Shown as soon as both dates are there, as the design does.
  const datesWrong =
    values.issueDate !== '' &&
    values.expiryDate !== '' &&
    values.expiryDate <= values.issueDate;
  const errors: Errors = {
    name:
      tried && !values.name.trim()
        ? 'Enter the certification name.'
        : serverErrors.name,
    issuingAuthority:
      tried && !values.issuingAuthority.trim()
        ? 'Enter the issuing authority.'
        : serverErrors.issuingAuthority,
    issueDate:
      tried && !values.issueDate
        ? 'Enter the issue date.'
        : serverErrors.issueDate,
    expiryDate: datesWrong ? EXPIRY_BEFORE_ISSUE : serverErrors.expiryDate,
    // A refused file is shown by the drop area itself.
    file:
      tried && !certification && !file
        ? 'Choose the certificate PDF.'
        : serverErrors.file,
  };

  const focusFirstError = () =>
    // After React has drawn the errors.
    requestAnimationFrame(() => {
      const field = FIELDS.find(
        (key) => document.getElementById(`${ids[key]}-error`) !== null,
      );
      if (field) document.getElementById(ids[field])?.focus();
    });

  const change =
    (field: keyof Values) => (event: ChangeEvent<HTMLInputElement>) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
      setServerErrors((current) => without(current, field));
    };

  const choose = (files: File[]) => {
    const [chosen, ...others] = files;
    if (!chosen) return;
    setServerErrors((current) => without(current, 'file'));
    const reason =
      fileError(chosen, PDF_RULE) ??
      (others.length > 0 ? 'Drop one PDF: the certificate is one file.' : null);
    setRefused(reason ? { file: chosen, reason } : null);
    if (!reason) setFile(chosen);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    const missing =
      !values.name.trim() ||
      !values.issuingAuthority.trim() ||
      !values.issueDate ||
      (!certification && !file);
    if (missing || datesWrong || refused) {
      focusFirstError();
      return;
    }
    const control = new AbortController();
    uploadControl.current = control;
    setProgress(0);
    save.mutate(
      {
        certificationId: certification?.id,
        progress: file
          ? { signal: control.signal, onProgress: setProgress }
          : undefined,
        input: {
          name: values.name.trim(),
          issuingAuthority: values.issuingAuthority.trim(),
          issueDate: values.issueDate,
          expiryDate: values.expiryDate,
          file,
        },
      },
      {
        onSuccess: (saved) => {
          toast.success(
            certification ? 'Certification saved.' : `Added “${saved.name}”.`,
          );
          onClose();
        },
        onError: (error) => {
          // Cancelled beside the progress: nothing was saved, nothing to say.
          if (isCancelled(error)) return;
          const found = fieldErrors(error);
          setServerErrors(found);
          if (Object.keys(found).length > 0) focusFirstError();
          else toast.error(error);
        },
      },
    );
  };

  const fileName = file?.name ?? certification?.file.name;
  const fileMeta = file
    ? `PDF · ${formatFileSize(file.size)}`
    : certification
      ? `PDF · ${formatFileSize(certification.file.sizeBytes)}`
      : null;
  const uploading = save.isPending && file !== null;

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title={certification ? 'Edit certification' : 'Add certification'}
      maxWidth={560}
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
            Cancel
          </Button>
          <Button
            type="submit"
            color="inverse"
            loading={save.isPending}
            // As the design: no saving while a date or the file is wrong.
            disabled={datesWrong || refused !== null}
          >
            {certification ? 'Save certification' : 'Add certification'}
          </Button>
        </>
      }
    >
      <DialogContent>
        <Stack sx={{ gap: 4 }}>
          <FormField
            id={ids.name}
            label="Certification name"
            required
            error={errors.name}
          >
            <OutlinedInput
              id={ids.name}
              autoFocus
              value={values.name}
              onChange={change('name')}
              placeholder="e.g. Fair Wear Leader"
              inputProps={{
                maxLength: TEXT_MAX,
                'aria-describedby': describedBy(ids.name, errors.name),
              }}
            />
          </FormField>
          <FormField
            id={ids.issuingAuthority}
            label="Issuing authority"
            required
            error={errors.issuingAuthority}
          >
            <OutlinedInput
              id={ids.issuingAuthority}
              value={values.issuingAuthority}
              onChange={change('issuingAuthority')}
              placeholder="Organisation that issued it"
              inputProps={{
                maxLength: TEXT_MAX,
                'aria-describedby': describedBy(
                  ids.issuingAuthority,
                  errors.issuingAuthority,
                ),
              }}
            />
          </FormField>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 4,
            }}
          >
            <FormField
              id={ids.issueDate}
              label="Issue date"
              required
              error={errors.issueDate}
            >
              <OutlinedInput
                id={ids.issueDate}
                type="date"
                value={values.issueDate}
                onChange={change('issueDate')}
                inputProps={{
                  'aria-describedby': describedBy(
                    ids.issueDate,
                    errors.issueDate,
                  ),
                }}
              />
            </FormField>
            <FormField
              id={ids.expiryDate}
              label="Expiry date"
              error={errors.expiryDate}
            >
              <OutlinedInput
                id={ids.expiryDate}
                type="date"
                value={values.expiryDate}
                onChange={change('expiryDate')}
                inputProps={{
                  'aria-describedby': describedBy(
                    ids.expiryDate,
                    errors.expiryDate,
                  ),
                }}
              />
            </FormField>
          </Box>

          <FormControl
            required
            error={Boolean(errors.file)}
            fullWidth
            role="group"
            aria-labelledby={fileLabelId}
            sx={{ gap: 1.5 }}
          >
            <FormLabel id={fileLabelId} component="span">
              Certificate PDF
            </FormLabel>
            {fileName && (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 3,
                  px: 3,
                  py: 2.5,
                  borderRadius: '8px',
                  bgcolor: 'dpp.deactivatedBg',
                }}
              >
                <InsertDriveFileOutlined
                  aria-hidden
                  sx={{ color: 'text.secondary' }}
                />
                <Stack sx={{ flex: '1 1 200px', minWidth: 0 }}>
                  <Typography
                    sx={{
                      fontSize: 14,
                      fontWeight: 500,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {fileName}
                  </Typography>
                  <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                    {fileMeta}
                    {file && certification ? ' · replaces the current PDF' : ''}
                  </Typography>
                </Stack>
              </Box>
            )}
            <DropZone
              rule={PDF_RULE}
              prompt={
                fileName
                  ? 'Drag another PDF here or'
                  : 'Drag the certificate PDF here or'
              }
              choose="choose a file"
              purpose="for the certificate"
              onFiles={choose}
              uploads={
                uploading
                  ? [
                      {
                        id: 0,
                        name: file.name,
                        size: file.size,
                        progress,
                        state: 'uploading',
                      },
                    ]
                  : []
              }
              onCancel={() => uploadControl.current?.abort()}
              rejections={refused ? [refused.reason] : []}
              disabled={save.isPending && !uploading}
              chooseId={ids.file}
              describedBy={describedBy(ids.file, errors.file)}
            />
            {errors.file && (
              <FormHelperText
                id={`${ids.file}-error`}
                role="alert"
                sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}
              >
                <ErrorOutlineOutlined sx={{ fontSize: 16 }} />
                {errors.file}
              </FormHelperText>
            )}
          </FormControl>
        </Stack>
      </DialogContent>
    </AppDialog>
  );
}

function without(errors: Errors, field: Field): Errors {
  const rest = { ...errors };
  delete rest[field];
  return rest;
}

/** The API's reasons by field: 400 and 422 list them; 413 and 415 are about the file. */
function fieldErrors(error: Error): Errors {
  if (!(error instanceof ApiError)) return {};
  if (error.status === 413 || error.status === 415) {
    return { file: error.message };
  }
  const found: Errors = {};
  for (const field of FIELDS) {
    const message = error.fieldError(field);
    if (message) found[field] = message;
  }
  return found;
}
