'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import type { SxProps, Theme } from '@mui/material/styles';
import { type ReactNode, useRef, useState } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { useToast } from '@/components/feedback/Toaster';
import { useLocale, useMessages } from '@/i18n/I18nProvider';
import { fileNameFrom } from '../pdf/pdf-text';

/**
 * Downloads a passport's PDF (design B7 · Export states): "Preparing PDF…"
 * with a spinner while it is made, then the browser saves it; a failure
 * says "Couldn’t create the PDF. Try again." with Try again. The button
 * stays focusable while busy (aria-disabled, not disabled), so focus isn't
 * lost. Only for a live passport: withdrawn ones have no PDF. The PDF is in
 * the interface's language.
 */
export function PdfButton({
  publicId,
  icon,
  children,
  sx,
}: {
  publicId: string;
  icon: ReactNode;
  /** "PDF" on the passport page, "Export PDF" in the back office. */
  children: string;
  sx?: SxProps<Theme>;
}) {
  const [preparing, setPreparing] = useState(false);
  const busy = useRef(false);
  const toast = useToast();
  const locale = useLocale();
  const t = useMessages().passport;

  async function download() {
    if (busy.current) return;
    busy.current = true;
    setPreparing(true);
    try {
      const address = `/passport/${encodeURIComponent(publicId)}/pdf`;
      // English is the PDF's default, so its address stays as it was; another
      // language is named in the link (?lang=it), so the link alone says
      // which PDF it is, cookie or not.
      const response = await fetch(
        locale === 'en' ? address : `${address}?lang=${locale}`,
      );
      if (!response.ok) throw new Error(`The PDF answered ${response.status}.`);
      save(
        await response.blob(),
        fileNameFrom(response.headers.get('Content-Disposition')) ??
          `${t.pdf.fileWord}.pdf`,
      );
    } catch {
      toast.retry(t.pdfButton.failed, () => {
        void download();
      });
    } finally {
      busy.current = false;
      setPreparing(false);
    }
  }

  return (
    <>
      <Button
        variant="outlined"
        color="inherit"
        aria-disabled={preparing || undefined}
        aria-busy={preparing || undefined}
        onClick={() => void download()}
        startIcon={
          preparing ? (
            <CircularProgress
              aria-hidden
              color="inherit"
              size={16}
              thickness={5}
            />
          ) : (
            icon
          )
        }
        sx={[
          preparing && { color: 'dpp.textBody', cursor: 'progress' },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        {preparing ? t.pdfButton.preparing : children}
      </Button>
      <Box component="span" role="status" sx={visuallyHidden}>
        {preparing ? t.pdfButton.preparingStatus : ''}
      </Box>
    </>
  );
}

/** Hands the file to the browser's downloads, named as the server named it. */
function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Long enough for the browser to start the download.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
