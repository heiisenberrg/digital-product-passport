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
import { ApiError } from '@/lib/api/client';
import { formatFileSize } from '@/lib/format/number';
import {
  type Certification,
  type CertificationInput,
  useSaveCertification,
} from '../api';

/** The API's limits (certifications.schemas.ts, files/uploads.ts). */
const TEXT_MAX = 200;
const PDF_MAX_BYTES = 20 * 1024 * 1024;
const EXPIRY_BEFORE_ISSUE = 'The expiry date must be after the issue date.';
const FILE_HINT = 'PDF up to 20 MB';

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
  const fileInput = useRef<HTMLInputElement>(null);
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
    file:
      refused?.reason ??
      (tried && !certification && !file
        ? 'Choose the certificate PDF.'
        : serverErrors.file),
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

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    // Cleared, so choosing the same file again still counts as a change.
    event.target.value = '';
    if (!chosen) return;
    setServerErrors((current) => without(current, 'file'));
    const reason = pdfError(chosen);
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
    save.mutate(
      {
        certificationId: certification?.id,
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
          const found = fieldErrors(error);
          setServerErrors(found);
          if (Object.keys(found).length > 0) focusFirstError();
          else toast.error(error);
        },
      },
    );
  };

  const shown = refused?.file ?? file;
  const fileName = shown?.name ?? certification?.file.name;
  const fileMeta = refused
    ? refusedMeta(refused.file)
    : shown
      ? `PDF · ${formatFileSize(shown.size)}`
      : certification
        ? `PDF · ${formatFileSize(certification.file.sizeBytes)}`
        : null;
  const chooseButton = (
    <Button
      id={ids.file}
      variant="outlined"
      color="inherit"
      onClick={() => fileInput.current?.click()}
      disabled={save.isPending}
      aria-describedby={describedBy(ids.file, errors.file, FILE_HINT)}
    >
      Choose PDF
    </Button>
  );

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
            <input
              ref={fileInput}
              type="file"
              accept="application/pdf,.pdf"
              hidden
              onChange={choose}
            />
            {fileName ? (
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 3,
                  px: 3,
                  py: 2.5,
                  borderRadius: '8px',
                  bgcolor: 'dpp.deactivatedBg',
                  border: refused ? '2px solid' : 'none',
                  borderColor: 'error.main',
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
                  </Typography>
                </Stack>
                {chooseButton}
              </Box>
            ) : (
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 3,
                }}
              >
                {chooseButton}
                <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                  No file chosen
                </Typography>
              </Box>
            )}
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
            <FormHelperText id={`${ids.file}-hint`} error={false}>
              {FILE_HINT}
            </FormHelperText>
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

/** Why a chosen file can't be the certificate, in the design's words, or null. */
function pdfError(file: File): string | null {
  const isPdf =
    file.type === 'application/pdf' ||
    (file.type === '' && /\.pdf$/i.test(file.name));
  if (!isPdf) return `${file.name}: only PDF files are accepted.`;
  if (file.size > PDF_MAX_BYTES) {
    return `${file.name} is ${formatFileSize(file.size)}; PDFs can be up to 20 MB.`;
  }
  return null;
}

/** "PDF · 24.6 MB · too large", or "DOCX file · not accepted". */
function refusedMeta(file: File): string {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    return `PDF · ${formatFileSize(file.size)} · too large`;
  }
  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1];
  return `${extension ? `${extension.toUpperCase()} file` : 'This file'} · not accepted`;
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
