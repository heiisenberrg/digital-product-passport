'use client';

import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import OutlinedInput from '@mui/material/OutlinedInput';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
} from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { useToast } from '@/components/feedback/Toaster';
import { describedBy, FormField } from '@/components/form/FormField';
import { useLeaveWarning } from '@/components/form/useLeaveWarning';
import { ApiError } from '@/lib/api/client';
import { formatFileSize } from '@/lib/format/number';
import {
  DOCUMENT_KINDS,
  type DocumentKind,
  type Product,
  type ProductDocument,
  useDocuments,
  useRemoveDocument,
  useSaveDocumentTitles,
  useUploadDocument,
} from '../api';

/** The API's limits (documents.schemas.ts, files/uploads.ts). */
const TITLE_MAX = 120;
const PDF_MAX_BYTES = 20 * 1024 * 1024;

const SLOT_NAMES: Record<DocumentKind, string> = {
  user_manual: 'User manual',
  warranty: 'Warranty',
  technical_datasheet: 'Technical datasheet',
};

const HINT = { fontSize: 13, color: 'text.secondary' } as const;

/** The Documents tab: three slots, one PDF each. */
export function DocumentsSection({ product }: { product: Product }) {
  const documents = useDocuments(product.id);
  if (documents.isPending) {
    return (
      <Stack
        role="status"
        aria-busy="true"
        aria-label="Loading"
        sx={{ gap: 5 }}
      >
        {DOCUMENT_KINDS.map((kind) => (
          <Card key={kind} sx={{ p: 5, display: 'grid', gap: 3 }}>
            <Skeleton variant="rounded" width={140} height={14} />
            <Skeleton variant="rounded" height={44} />
            <Skeleton variant="rounded" height={52} />
          </Card>
        ))}
      </Stack>
    );
  }
  if (documents.isError) {
    return (
      <Alert
        severity="error"
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => void documents.refetch()}
          >
            Try again
          </Button>
        }
      >
        Couldn’t load the documents.
      </Alert>
    );
  }
  return <DocumentsForm product={product} documents={documents.data} />;
}

/**
 * Uploads, replacements and removals are saved at once (the file has to
 * travel anyway); titles wait for "Save changes".
 */
function DocumentsForm({
  product,
  documents,
}: {
  product: Product;
  documents: ProductDocument[];
}) {
  const toast = useToast();
  const upload = useUploadDocument(product.id);
  const remove = useRemoveDocument(product.id);
  const save = useSaveDocumentTitles(product.id);
  const uid = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  /** The slot the file picker was opened for. */
  const picking = useRef<DocumentKind | null>(null);
  /** Titles as edited, by document id. */
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  /** Why the last chosen file wasn't added. */
  const [rejected, setRejected] = useState<string | null>(null);
  const [uploading, setUploading] = useState<DocumentKind | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const byKind = new Map(documents.map((doc) => [doc.kind, doc]));
  const titleOf = (doc: ProductDocument) => titles[doc.id] ?? doc.title;
  const edited = documents.filter(
    (doc) =>
      titles[doc.id] !== undefined && titles[doc.id]?.trim() !== doc.title,
  );
  const dirty = edited.length > 0;
  const busy = uploading !== null || remove.isPending || save.isPending;
  useLeaveWarning(dirty || uploading !== null);

  const ids = {
    title: (kind: DocumentKind) => `${uid}-${kind}-title`,
    heading: (kind: DocumentKind) => `${uid}-${kind}-heading`,
    // Two ids, not one: after a removal the Replace button lingers until the
    // list catches up, and focus must wait for the Choose button.
    choose: (kind: DocumentKind) => `${uid}-${kind}-choose`,
    replace: (kind: DocumentKind) => `${uid}-${kind}-replace`,
  };
  const titleError = (doc: ProductDocument) =>
    tried && !titleOf(doc).trim() ? 'Enter a title.' : undefined;
  /**
   * Where focus goes once React has drawn the change: the element may not
   * exist yet, or still be disabled by the request that just ended.
   */
  const focusTarget = useRef<string | null>(null);
  // A render even when nothing else changed, so the effect below runs.
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const focus = (id: string) => {
    focusTarget.current = id;
    rerender();
  };
  useEffect(() => {
    const element = focusTarget.current
      ? document.getElementById(focusTarget.current)
      : null;
    if (!element || element.matches(':disabled')) return;
    focusTarget.current = null;
    element.focus();
  });

  const pick = (kind: DocumentKind) => {
    picking.current = kind;
    fileInput.current?.click();
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Cleared, so choosing the same file again still counts as a change.
    event.target.value = '';
    const kind = picking.current;
    if (!file || !kind) return;
    const reason = pdfError(file);
    setRejected(reason);
    if (reason) return;
    const replacing = byKind.has(kind);
    setUploading(kind);
    upload.mutate(
      { kind, file },
      {
        onSuccess: (saved) => {
          const message = `${saved.title} ${replacing ? 'replaced' : 'added'}.`;
          toast.success(message);
          setAnnouncement(message);
          focus(ids.replace(kind));
        },
        onError: (error) => {
          setRejected(uploadError(file, error));
          focus(replacing ? ids.replace(kind) : ids.choose(kind));
        },
        onSettled: () => setUploading(null),
      },
    );
  };

  const removeDocument = (doc: ProductDocument) => {
    remove.mutate(doc.id, {
      onSuccess: () => {
        setTitles((current) => {
          const rest = { ...current };
          delete rest[doc.id];
          return rest;
        });
        const message = `Removed ${doc.title}.`;
        toast.success(message);
        setAnnouncement(message);
        focus(ids.choose(doc.kind));
      },
      onError: (error) => {
        toast.error(error);
        focus(ids.replace(doc.kind));
      },
    });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    const blank = edited.find((doc) => !titleOf(doc).trim());
    if (blank) {
      focus(ids.title(blank.kind));
      return;
    }
    save.mutate(
      edited.map((doc) => ({ documentId: doc.id, title: titleOf(doc).trim() })),
      {
        onSuccess: () => {
          setTitles({});
          setTried(false);
          toast.success('Changes saved.');
        },
        onError: (error) => toast.error(error),
      },
    );
  };

  return (
    <Box
      component="form"
      noValidate
      onSubmit={submit}
      sx={{ display: 'flex', flexDirection: 'column', gap: 5 }}
    >
      <input
        ref={fileInput}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={onPick}
      />
      <Typography sx={{ fontSize: 14, color: 'dpp.textBody' }}>
        Optional. Visitors can download these from the passport. PDF only, up to
        20 MB each.
      </Typography>

      {rejected && (
        <Alert severity="error" onClose={() => setRejected(null)}>
          {rejected}
        </Alert>
      )}

      {DOCUMENT_KINDS.map((kind) => {
        const doc = byKind.get(kind);
        const name = SLOT_NAMES[kind].toLowerCase();
        return (
          <Card
            key={kind}
            component="section"
            aria-labelledby={ids.heading(kind)}
            sx={{ p: 5, display: 'flex', flexDirection: 'column', gap: 3.5 }}
          >
            <Typography
              id={ids.heading(kind)}
              component="h2"
              sx={{
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'text.secondary',
              }}
            >
              {SLOT_NAMES[kind]}
            </Typography>
            {doc ? (
              <>
                <FormField
                  id={ids.title(kind)}
                  label="Title"
                  error={titleError(doc)}
                >
                  <OutlinedInput
                    id={ids.title(kind)}
                    value={titleOf(doc)}
                    onChange={(event) =>
                      setTitles((current) => ({
                        ...current,
                        [doc.id]: event.target.value,
                      }))
                    }
                    placeholder={`e.g. ${SLOT_NAMES[kind]}`}
                    inputProps={{
                      maxLength: TITLE_MAX,
                      'aria-describedby': describedBy(
                        ids.title(kind),
                        titleError(doc),
                      ),
                    }}
                  />
                </FormField>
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
                      {doc.file.name}
                    </Typography>
                    <Typography sx={HINT}>
                      PDF · {formatFileSize(doc.file.sizeBytes)}
                    </Typography>
                  </Stack>
                  <Button
                    id={ids.replace(kind)}
                    variant="outlined"
                    color="inherit"
                    disabled={busy}
                    onClick={() => pick(kind)}
                    aria-label={`Replace ${name} PDF`}
                  >
                    {uploading === kind ? 'Uploading…' : 'Replace'}
                  </Button>
                  <Button
                    variant="outlined"
                    color="error"
                    disabled={busy}
                    onClick={() => removeDocument(doc)}
                    aria-label={`Remove ${name}`}
                  >
                    Remove
                  </Button>
                </Box>
              </>
            ) : (
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 3,
                }}
              >
                <Button
                  id={ids.choose(kind)}
                  variant="outlined"
                  color="inherit"
                  disabled={busy}
                  onClick={() => pick(kind)}
                  aria-label={`Choose ${name} PDF`}
                >
                  {uploading === kind ? 'Uploading…' : 'Choose PDF'}
                </Button>
                <Typography sx={HINT}>No PDF yet</Typography>
              </Box>
            )}
          </Card>
        );
      })}

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 3,
        }}
      >
        <Typography sx={HINT}>
          Uploads, replacements and removals are saved at once.
        </Typography>
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 3,
          }}
        >
          {product.status === 'PUBLISHED' && (
            <Typography sx={HINT}>
              Saved changes go live when you publish again.
            </Typography>
          )}
          <Button
            type="submit"
            color="inverse"
            loading={save.isPending}
            disabled={!dirty || uploading !== null}
          >
            Save changes
          </Button>
        </Box>
      </Box>

      <Box aria-live="polite" sx={visuallyHidden}>
        {announcement}
      </Box>
    </Box>
  );
}

const notPdf = (file: File) => `${file.name}: only PDF files are accepted.`;
const tooLarge = (file: File) =>
  `${file.name} is ${formatFileSize(file.size)}; PDFs can be up to 20 MB.`;

/** Why a chosen file can't be uploaded, in the design's words, or null. */
function pdfError(file: File): string | null {
  const isPdf =
    file.type === 'application/pdf' ||
    (file.type === '' && /\.pdf$/i.test(file.name));
  if (!isPdf) return notPdf(file);
  if (file.size > PDF_MAX_BYTES) return tooLarge(file);
  return null;
}

/**
 * Why the API refused a file. A 415 is a file that only looks like a PDF (the
 * API reads its bytes); a 413 is one the browser misjudged as small enough.
 */
function uploadError(file: File, error: unknown): string {
  if (!(error instanceof ApiError)) {
    return `${file.name}: it couldn’t be uploaded.`;
  }
  if (error.status === 415) return notPdf(file);
  if (error.status === 413) return tooLarge(file);
  return `${file.name}: ${error.fieldError('file') ?? error.message}`;
}
