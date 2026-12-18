'use client';

import CancelOutlined from '@mui/icons-material/CancelOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { useId, useState } from 'react';
import { useFocusAfterRender } from '@/components/a11y/useFocusAfterRender';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { ApiText } from '@/components/feedback/ApiText';
import { CopyButton } from '@/components/feedback/CopyButton';
import { errorMessage } from '@/components/feedback/error-message';
import { useToast } from '@/components/feedback/Toaster';
import { DrawIn } from '@/components/motion/DrawIn';
import { Stamp } from '@/components/motion/Stamp';
import { useLocale, useMessages } from '@/i18n/I18nProvider';
import { ApiError } from '@/lib/api/client';
import {
  type PassportBrief,
  type Product,
  type PublishReadiness,
  usePublish,
} from '../api';
import { blockedItems, thingsNeeded } from '../readiness';
import { QrCodeImage } from './QrCodeDialog';
import { sectionHref, sectionLabel } from '../sections';

export type PublishStep = 'confirm' | 'blocked';

interface PublishDialogProps {
  open: boolean;
  onClose: () => void;
  product: Product;
  readiness: PublishReadiness | undefined;
  /** What the Publish button found: ready to confirm, or blocked. */
  step: PublishStep;
  /** "Download QR" on the success step: this dialog closes, the QR dialog opens. */
  onShowQr: (passport: PassportBrief) => void;
}

/**
 * What the header's Publish button opens. Ready: "Publish {name}?" the first
 * time, "Publish version 4?" after that, then "Version 4 is live". Not ready:
 * what's missing, each with a link to its tab. A publish the server refuses
 * (someone changed the product meanwhile) turns into the blocked list too;
 * one it refuses as a conflict (the live version already shows all this)
 * shows the API's reason. Success shows the new QR code, with Download QR to
 * get it in a file.
 */
export function PublishDialog({
  open,
  onClose,
  product,
  readiness,
  step,
  onShowQr,
}: PublishDialogProps) {
  const t = useMessages();
  const locale = useLocale();
  const words = t.publishing.publishDialog;
  const toast = useToast();
  const publish = usePublish(product.id);
  const focus = useFocusAfterRender();
  const descriptionId = useId();
  const openId = useId();
  const closeId = useId();
  const [published, setPublished] = useState<PassportBrief | null>(null);
  const [refused, setRefused] = useState(false);
  const [conflict, setConflict] = useState<ApiError | null>(null);

  const nextVersion = (product.passport?.version ?? 0) + 1;
  const confirm = () =>
    publish.mutate(undefined, {
      onSuccess: (passport) => {
        setPublished(passport);
        // The Publish button is gone: focus goes to the next thing to do.
        focus(openId);
      },
      onError: (error) => {
        if (error instanceof ApiError && error.status === 422) {
          setRefused(true);
        } else if (error instanceof ApiError && error.status === 409) {
          setConflict(error);
          // The Publish button is gone: Close takes the focus.
          focus(closeId);
        } else {
          toast.error(error, words.failed);
        }
      },
    });

  if (published) {
    return (
      <AppDialog
        open={open}
        onClose={onClose}
        title={words.live(published.version)}
        maxWidth={600}
        top={96}
        describedBy={descriptionId}
        actions={
          <>
            <Button
              variant="outlined"
              color="inherit"
              onClick={() => onShowQr(published)}
              startIcon={<DownloadOutlined />}
            >
              {t.publishing.downloadQr}
            </Button>
            <Button
              id={openId}
              href={published.url}
              target="_blank"
              rel="noopener"
              startIcon={<OpenInNewOutlined />}
            >
              {words.openPassport}
            </Button>
          </>
        }
      >
        <Box
          sx={{
            p: '16px 24px 20px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            gap: 6,
          }}
        >
          <Box
            sx={{
              flex: 'none',
              p: '10px',
              border: 1,
              borderColor: 'divider',
              borderRadius: '12px',
              bgcolor: 'common.white',
            }}
          >
            <DrawIn>
              <QrCodeImage productId={product.id} size={160} />
            </DrawIn>
          </Box>
          <Box
            sx={{
              flex: '1 1 260px',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {/* The seal that stamps down on the success step. */}
            <Stamp>{t.common.status.published}</Stamp>
            <Box>
              <Typography
                id={`${openId}-label`}
                sx={{ fontSize: 13, fontWeight: 500, color: 'dpp.textBody' }}
              >
                {t.publishing.passportId}
              </Typography>
              <Box
                sx={{
                  mt: 1.5,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  pl: 3.5,
                  pr: 1,
                  minHeight: 44,
                  border: 1,
                  borderColor: 'dpp.inputBorder',
                  borderRadius: '8px',
                  bgcolor: 'dpp.surfaceMuted',
                }}
              >
                <Typography
                  aria-labelledby={`${openId}-label`}
                  variant="mono"
                  sx={{ flex: 1, minWidth: 0, wordBreak: 'break-all' }}
                >
                  {published.publicId}
                </Typography>
                <CopyButton
                  value={published.publicId}
                  label={words.copyPassportId}
                />
              </Box>
            </Box>
            <Typography
              id={descriptionId}
              sx={{
                p: '12px 14px',
                borderRadius: '10px',
                bgcolor: 'dpp.deactivatedBg',
                fontSize: 13,
                lineHeight: '20px',
              }}
            >
              {words.frozen}
            </Typography>
          </Box>
        </Box>
      </AppDialog>
    );
  }

  if (step === 'blocked' || refused) {
    return (
      <AppDialog
        open={open}
        onClose={onClose}
        title={
          readiness && !readiness.ready
            ? thingsNeeded(readiness.missing, locale)
            : words.checking
        }
        maxWidth={600}
        top={96}
        describedBy={descriptionId}
        actions={
          <Button color="inverse" onClick={onClose}>
            {t.common.close}
          </Button>
        }
      >
        <Box sx={BODY}>
          <Typography id={descriptionId} sx={{ mb: 3, fontSize: 15 }}>
            {words.completeThese}
          </Typography>
          {readiness ? (
            <Box
              component="ul"
              sx={{
                m: 0,
                p: 0,
                listStyle: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              {blockedItems(readiness, locale).map((item) => (
                <li key={item.label}>
                  <Box
                    component={NextLink}
                    href={sectionHref(product.id, item.section)}
                    onClick={onClose}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 2.5,
                      minHeight: 44,
                      px: 3,
                      border: 1,
                      borderColor: 'divider',
                      borderRadius: '8px',
                      color: 'text.primary',
                      textDecoration: 'none',
                      fontSize: 14,
                      '&:hover': { bgcolor: 'dpp.surfaceMuted' },
                    }}
                  >
                    <CancelOutlined
                      aria-hidden
                      sx={{ fontSize: 18, color: 'error.main' }}
                    />
                    <Box component="span" sx={{ flex: 1, fontWeight: 500 }}>
                      {item.label}
                    </Box>
                    <Box
                      component="span"
                      sx={{
                        fontSize: 13,
                        color: 'text.secondary',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {sectionLabel(item.section, locale)} →
                    </Box>
                  </Box>
                </li>
              ))}
            </Box>
          ) : (
            <Skeleton variant="rounded" height={44} />
          )}
        </Box>
      </AppDialog>
    );
  }

  const first = !product.passport;
  const refusal = conflict && errorMessage(conflict, locale);
  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title={
        first
          ? words.confirmFirst(product.name)
          : words.confirmNext(nextVersion)
      }
      maxWidth={600}
      top={96}
      describedBy={descriptionId}
      busy={publish.isPending}
      actions={
        refusal ? (
          <Button id={closeId} color="inverse" onClick={onClose}>
            {t.common.close}
          </Button>
        ) : (
          <>
            <Button
              variant="outlined"
              color="inherit"
              onClick={onClose}
              disabled={publish.isPending}
            >
              {t.common.cancel}
            </Button>
            <Button
              onClick={confirm}
              loading={publish.isPending}
              loadingPosition="start"
            >
              {publish.isPending
                ? words.publishing
                : t.publishing.publishV(nextVersion)}
            </Button>
          </>
        )
      }
    >
      {refusal ? (
        <Box sx={BODY}>
          {/* English shows the API's sentence; Italian puts a heading over it. */}
          <Alert id={descriptionId} severity="info" sx={{ fontSize: 15 }}>
            {refusal.detail ? (
              <>
                <AlertTitle>{refusal.title}</AlertTitle>
                <ApiText>{refusal.detail}</ApiText>
              </>
            ) : (
              refusal.title
            )}
          </Alert>
        </Box>
      ) : (
        <Typography id={descriptionId} sx={{ ...BODY, fontSize: 15 }}>
          {first ? words.firstBody : words.nextBody}
        </Typography>
      )}
    </AppDialog>
  );
}

/** The design's dialog body: 15/24, padded under the title. */
const BODY = {
  px: 6,
  pt: 3,
  pb: 5,
  lineHeight: '24px',
  color: 'dpp.textBody',
} as const;
