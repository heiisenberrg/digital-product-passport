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
import { type FormEvent, useId, useState } from 'react';
import { useFocusAfterRender } from '@/components/a11y/useFocusAfterRender';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { useToast } from '@/components/feedback/Toaster';
import { describedBy, FormField } from '@/components/form/FormField';
import { useLeaveWarning } from '@/components/form/useLeaveWarning';
import { DropZone } from '@/components/upload/DropZone';
import { useUploadQueue } from '@/components/upload/useUploadQueue';
import { fileError, PDF_RULE, refusalOf } from '@/lib/files/file-rules';
import { formatFileSize } from '@/lib/format/number';
import {
  DOCUMENT_KINDS,
  DOCUMENT_NAMES,
  type DocumentKind,
  type Product,
  type ProductDocument,
  useDocuments,
  useRemoveDocument,
  useSaveDocumentTitles,
  useUploadDocument,
} from '../api';

/** The API's limit (documents.schemas.ts). */
const TITLE_MAX = 120;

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
  const queue = useUploadQueue();
  const uid = useId();
  /** Titles as edited, by document id. */
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  /** Why the file last chosen for each slot wasn't added. */
  const [rejected, setRejected] = useState<
    Partial<Record<DocumentKind, string[]>>
  >({});
  /** The slot whose file is uploading. */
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
    choose: (kind: DocumentKind) => `${uid}-${kind}-choose`,
    remove: (kind: DocumentKind) => `${uid}-${kind}-remove`,
  };
  const titleError = (doc: ProductDocument) =>
    tried && !titleOf(doc).trim() ? 'Enter a title.' : undefined;
  const focus = useFocusAfterRender();

  const choose = async (kind: DocumentKind, files: File[]) => {
    const [file, ...others] = files;
    if (!file) return;
    const reasons = others.map(
      (other) => `${other.name}: a slot holds one PDF.`,
    );
    const reason = fileError(file, PDF_RULE);
    if (reason) reasons.unshift(reason);
    setRejected((now) => ({ ...now, [kind]: reasons }));
    if (reason) return;

    const replacing = byKind.has(kind);
    setUploading(kind);
    const result = await queue.start([file], (chosen, progress) =>
      upload.mutateAsync({ kind, file: chosen, progress }),
    );
    setUploading(null);
    const [failed] = result.failed;
    const [saved] = result.uploaded;
    if (failed) {
      setRejected((now) => ({
        ...now,
        [kind]: [...reasons, refusalOf(file, PDF_RULE, failed.error)],
      }));
    } else if (saved) {
      const message = `${saved.answer.title} ${replacing ? 'replaced' : 'added'}.`;
      toast.success(message);
      setAnnouncement(message);
    }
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
        focus(ids.remove(doc.kind));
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
      <Typography sx={{ fontSize: 14, color: 'dpp.textBody' }}>
        Optional. Visitors can download these from the passport. PDF only, up to
        20 MB each.
      </Typography>

      {DOCUMENT_KINDS.map((kind) => {
        const doc = byKind.get(kind);
        const name = DOCUMENT_NAMES[kind].toLowerCase();
        const zone = (
          <DropZone
            rule={PDF_RULE}
            prompt={doc ? 'Drag a new PDF here or' : 'Drag a PDF here or'}
            choose="choose a file"
            purpose={doc ? `to replace the ${name}` : `for the ${name}`}
            onFiles={(files) => void choose(kind, files)}
            uploads={uploading === kind ? queue.rows : []}
            onCancel={queue.cancel}
            rejections={rejected[kind]}
            disabled={busy && uploading !== kind}
            chooseId={ids.choose(kind)}
          />
        );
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
              {DOCUMENT_NAMES[kind]}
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
                    placeholder={`e.g. ${DOCUMENT_NAMES[kind]}`}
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
                    id={ids.remove(kind)}
                    variant="outlined"
                    color="error"
                    disabled={busy}
                    onClick={() => removeDocument(doc)}
                    aria-label={`Remove ${name}`}
                  >
                    Remove
                  </Button>
                </Box>
                {zone}
              </>
            ) : (
              zone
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
