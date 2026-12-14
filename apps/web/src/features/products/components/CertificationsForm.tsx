'use client';

import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useId, useRef, useState } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { StatusPill } from '@/components/feedback/StatusPill';
import { useToast } from '@/components/feedback/Toaster';
import { formatDay } from '@/lib/format/date';
import { formatFileSize } from '@/lib/format/number';
import {
  type Certification,
  fileSrc,
  type Product,
  useCertifications,
  useRemoveCertification,
} from '../api';
import { CertificationDialog } from './CertificationDialog';

const HINT = { fontSize: 13, color: 'text.secondary' } as const;

type DialogState = {
  key: number;
  open: boolean;
  certification?: Certification;
};

/**
 * The Certifications tab: one card per certification, each with its PDF.
 * Adding and editing happen in a dialog, and each change is saved at once.
 */
export function CertificationsSection({ product }: { product: Product }) {
  const certifications = useCertifications(product.id);
  const remove = useRemoveCertification(product.id);
  const toast = useToast();
  const uid = useId();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const opened = useRef(0);
  const [announcement, setAnnouncement] = useState('');
  const addId = `${uid}-add`;
  const editId = (id: string) => `${uid}-${id}-edit`;

  // Each opening mounts a fresh dialog (new key), so no input or error lingers.
  // Closing only flips `open`: the content stays while the dialog fades out.
  const openDialog = (certification?: Certification) =>
    setDialog({ key: ++opened.current, open: true, certification });
  const closeDialog = () =>
    setDialog((current) => current && { ...current, open: false });

  const removeOne = (certification: Certification) => {
    const list = certifications.data ?? [];
    const index = list.findIndex((item) => item.id === certification.id);
    const neighbour = list[index + 1] ?? list[index - 1];
    remove.mutate(certification.id, {
      onSuccess: () => {
        const message = `Removed “${certification.name}”.`;
        toast.success(message);
        setAnnouncement(message);
        // After React has drawn the list without it.
        requestAnimationFrame(() =>
          document
            .getElementById(neighbour ? editId(neighbour.id) : addId)
            ?.focus(),
        );
      },
      onError: (error) => toast.error(error),
    });
  };

  return (
    <Stack sx={{ gap: 5 }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 3,
        }}
      >
        <Stack sx={{ gap: 0.5 }}>
          <Typography sx={{ fontSize: 14, color: 'dpp.textBody' }}>
            Optional. Each certification needs a PDF. Changes save when you save
            the dialog.
          </Typography>
          {product.status === 'PUBLISHED' && (
            <Typography sx={HINT}>
              Saved changes go live when you publish again.
            </Typography>
          )}
        </Stack>
        <Button
          id={addId}
          variant="outlined"
          color="inherit"
          startIcon={<AddOutlined />}
          onClick={() => openDialog()}
          disabled={!certifications.isSuccess}
        >
          Add certification
        </Button>
      </Box>

      {certifications.isPending ? (
        <Stack
          role="status"
          aria-busy="true"
          aria-label="Loading"
          sx={{ gap: 5 }}
        >
          {[0, 1].map((row) => (
            <Card key={row} sx={{ p: 5, display: 'grid', gap: 3 }}>
              <Skeleton variant="rounded" width={220} height={20} />
              <Skeleton variant="rounded" height={40} />
              <Skeleton variant="rounded" height={52} />
            </Card>
          ))}
        </Stack>
      ) : certifications.isError ? (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => void certifications.refetch()}
            >
              Try again
            </Button>
          }
        >
          Couldn’t load the certifications.
        </Alert>
      ) : certifications.data.length === 0 ? (
        <Card sx={{ p: 6 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 600 }}>
            No certifications yet
          </Typography>
          <Typography sx={{ ...HINT, mt: 1 }}>
            Add one with its certificate PDF. They’re shown on the passport.
          </Typography>
        </Card>
      ) : (
        certifications.data.map((certification) => (
          <CertificationCard
            key={certification.id}
            certification={certification}
            editId={editId(certification.id)}
            busy={remove.isPending}
            onEdit={() => openDialog(certification)}
            onRemove={() => removeOne(certification)}
          />
        ))
      )}

      {dialog && (
        <CertificationDialog
          key={dialog.key}
          open={dialog.open}
          onClose={closeDialog}
          productId={product.id}
          certification={dialog.certification}
        />
      )}
      <Box aria-live="polite" sx={visuallyHidden}>
        {announcement}
      </Box>
    </Stack>
  );
}

function CertificationCard({
  certification,
  editId,
  busy,
  onEdit,
  onRemove,
}: {
  certification: Certification;
  editId: string;
  busy: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const headingId = useId();
  const { name, file } = certification;
  const expired = certification.status === 'expired';
  return (
    <Card
      component="article"
      aria-labelledby={headingId}
      sx={{ p: 5, display: 'flex', flexDirection: 'column', gap: 3.5 }}
    >
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 3,
        }}
      >
        <Stack sx={{ gap: 1.5, minWidth: 0 }}>
          <Typography
            id={headingId}
            component="h2"
            sx={{ fontSize: 16, fontWeight: 600, overflowWrap: 'anywhere' }}
          >
            {name}
          </Typography>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 2,
            }}
          >
            <StatusPill tone={expired ? 'withdrawn' : 'neutral'}>
              {expired ? 'Expired' : 'Valid'}
            </StatusPill>
            {expired && (
              <Typography sx={HINT}>
                Still shown on the passport, with an Expired chip
              </Typography>
            )}
          </Box>
        </Stack>
        <Box sx={{ display: 'flex', gap: 0.5, flex: 'none' }}>
          <IconButton id={editId} aria-label={`Edit ${name}`} onClick={onEdit}>
            <EditOutlined fontSize="small" />
          </IconButton>
          <IconButton
            aria-label={`Remove ${name}`}
            onClick={onRemove}
            disabled={busy}
            sx={{ color: 'error.main' }}
          >
            <DeleteOutlined fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      <Box
        component="dl"
        sx={{
          m: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: 3,
          fontSize: 14,
          '& dt': HINT,
          '& dd': { m: 0, overflowWrap: 'anywhere' },
        }}
      >
        <div>
          <dt>Issuing authority</dt>
          <dd>{certification.issuingAuthority}</dd>
        </div>
        <div>
          <dt>Issue date</dt>
          <dd>{formatDay(certification.issueDate)}</dd>
        </div>
        <div>
          <dt>Expiry date</dt>
          <dd>
            {certification.expiryDate
              ? formatDay(certification.expiryDate)
              : 'Doesn’t expire'}
          </dd>
        </div>
      </Box>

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
        <InsertDriveFileOutlined aria-hidden sx={{ color: 'text.secondary' }} />
        <Stack sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            sx={{ fontSize: 14, fontWeight: 500, overflowWrap: 'anywhere' }}
          >
            {file.name}
          </Typography>
          <Typography sx={HINT}>
            PDF · {formatFileSize(file.sizeBytes)}
          </Typography>
        </Stack>
        <IconButton
          component="a"
          href={fileSrc(file.url)}
          download={file.name}
          aria-label={`Download ${file.name}`}
        >
          <DownloadOutlined fontSize="small" />
        </IconButton>
      </Box>
    </Card>
  );
}
