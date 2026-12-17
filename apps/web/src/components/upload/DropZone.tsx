'use client';

import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import FileUploadOutlined from '@mui/icons-material/FileUploadOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import type { SxProps, Theme } from '@mui/material/styles';
import { type ReactNode, useEffect, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import type { FileRule } from '@/lib/files/file-rules';
import type { UploadRow } from './useUploadQueue';

export interface DropZoneProps {
  rule: FileRule;
  multiple?: boolean;
  /** "Drag an image here or", before the choose link. */
  prompt: string;
  /** "choose a file". */
  choose: string;
  /** What the file is for, completing the links' names: "for the cover image". */
  purpose: string;
  /** Under the prompt; the rule's own hint, in the page's language, by default. */
  hint?: string;
  /** Files chosen or dropped, in their order; checking them is the caller's. */
  onFiles: (files: File[]) => void;
  uploads?: UploadRow[];
  onCancel?: (id: number) => void;
  /** Why the last files weren't taken, one line each. */
  rejections?: ReactNode[];
  disabled?: boolean;
  /** The id of the visible choose link, for moving focus to it. */
  chooseId?: string;
  /** Ids describing the choose link: a field's hint and error. */
  describedBy?: string;
}

const LINK: SxProps<Theme> = {
  p: 0,
  border: 0,
  bgcolor: 'transparent',
  font: 'inherit',
  color: 'inherit',
  textDecoration: 'underline',
  cursor: 'pointer',
  borderRadius: '2px',
  '&:disabled': { cursor: 'default', color: 'text.disabled' },
};

/**
 * An upload area: drop files on it, or choose them with the link (a real
 * button, so the keyboard reaches it). It shows the design's four states:
 * idle, dragging over, uploading (each file with its progress and a Cancel)
 * and rejected.
 */
export function DropZone({
  rule,
  multiple = false,
  prompt,
  choose,
  purpose,
  hint,
  onFiles,
  uploads = [],
  onCancel,
  rejections = [],
  disabled = false,
  chooseId,
  describedBy,
}: DropZoneProps) {
  const t = useMessages();
  const words = t.shell.upload;
  const uploading = uploads.length > 0;
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    multiple,
    disabled: disabled || uploading,
    // The link opens the picker; the area itself isn't another tab stop.
    noClick: true,
    noKeyboard: true,
    // Every file reaches onFiles, so the caller can say why one isn't taken.
    onDrop: (accepted, refused) =>
      onFiles([...accepted, ...refused.map((refusal) => refusal.file)]),
  });
  const refused = rejections.length > 0;
  const current = uploads.find((row) => row.state === 'uploading');

  // The link gives way to the progress while files upload; when they are done
  // (or cancelled), focus that was lost with it comes back to the link.
  const wasUploading = useRef(false);
  useEffect(() => {
    if (wasUploading.current && !uploading && chooseId) {
      const lost =
        !document.activeElement || document.activeElement === document.body;
      if (lost) document.getElementById(chooseId)?.focus();
    }
    wasUploading.current = uploading;
  }, [uploading, chooseId]);

  const link = (text: string) => (
    <Box
      component="button"
      type="button"
      id={chooseId}
      onClick={open}
      disabled={disabled}
      aria-label={`${text[0]?.toUpperCase()}${text.slice(1)} ${purpose}`}
      aria-describedby={describedBy}
      sx={LINK}
    >
      {text}
    </Box>
  );

  return (
    <Box
      {...getRootProps()}
      sx={{
        minHeight: 120,
        boxSizing: 'border-box',
        p: 4,
        borderRadius: '10px',
        border: '1px dashed',
        borderColor: 'dpp.inputBorder',
        bgcolor: 'background.paper',
        color: 'dpp.textBody',
        fontSize: 13,
        lineHeight: '18px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: uploading ? 3 : 1.5,
        alignItems: uploading ? 'stretch' : 'center',
        textAlign: uploading ? 'left' : 'center',
        opacity: disabled ? 0.6 : 1,
        ...(isDragActive && {
          border: '2px solid',
          borderColor: 'primary.main',
          bgcolor: 'dpp.blueTint',
          // The tint's own text colour: primary on the tint is too faint in dark.
          color: 'dpp.blueTintText',
          fontWeight: 600,
          alignItems: 'center',
        }),
        ...(!isDragActive &&
          !uploading &&
          refused && {
            border: '2px solid',
            borderColor: 'error.main',
            bgcolor: 'dpp.errorTint',
            color: 'dpp.errorStrong',
            alignItems: 'flex-start',
            textAlign: 'left',
          }),
      }}
    >
      <input {...getInputProps({ accept: rule.accept })} />
      {isDragActive ? (
        <>
          <FileUploadOutlined aria-hidden sx={{ fontSize: 22 }} />
          <span>{words.release}</span>
        </>
      ) : uploading ? (
        <>
          {uploads.map((row) => (
            <UploadLine key={row.id} row={row} onCancel={onCancel} />
          ))}
          <Box aria-live="polite" sx={visuallyHidden}>
            {current ? words.uploading(current.name) : ''}
          </Box>
        </>
      ) : refused ? (
        <>
          <Box
            role="alert"
            sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
          >
            {rejections.map((reason, index) => (
              <Box
                key={index}
                sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}
              >
                <ErrorOutlineOutlined
                  aria-hidden
                  sx={{ fontSize: 16, mt: '1px', flex: 'none' }}
                />
                <span>{reason}</span>
              </Box>
            ))}
          </Box>
          <Box sx={{ color: 'dpp.textBody', fontWeight: 500 }}>
            {link(multiple ? words.chooseOther : words.chooseAnother)}
          </Box>
        </>
      ) : (
        <>
          <FileUploadOutlined
            aria-hidden
            sx={{ fontSize: 22, color: 'text.secondary' }}
          />
          <span>
            {prompt} {link(choose)}
          </span>
          <Box component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>
            {hint ?? t.shell.files[rule.kind].hint}
          </Box>
        </>
      )}
    </Box>
  );
}

function UploadLine({
  row,
  onCancel,
}: {
  row: UploadRow;
  onCancel?: (id: number) => void;
}) {
  const t = useMessages();
  const fmt = useFormats();
  const words = t.shell.upload;
  const percent = Math.round(row.progress * 100);
  // The whole file is sent: the API saves it even if the request is aborted.
  const saving = row.state === 'uploading' && row.progress >= 1;
  const status =
    row.state === 'done'
      ? words.uploaded
      : row.state === 'waiting'
        ? words.waiting
        : saving
          ? words.saving
          : `${percent}%`;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box
        sx={{ display: 'flex', gap: 2, alignItems: 'center', minHeight: 32 }}
      >
        <Box
          component="span"
          sx={{
            flex: 1,
            minWidth: 0,
            fontFamily: 'var(--font-mono), monospace',
            fontSize: 12,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {row.name}
        </Box>
        <Box component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>
          {status}
        </Box>
        {row.state !== 'done' && !saving && onCancel && (
          <Button
            variant="outlined"
            color="inherit"
            onClick={() => onCancel(row.id)}
            aria-label={words.cancelUploading(row.name)}
            sx={{ height: 32, minHeight: 32, px: 2.5, fontSize: 12 }}
          >
            {t.common.cancel}
          </Button>
        )}
      </Box>
      <LinearProgress
        variant="determinate"
        value={row.state === 'done' ? 100 : percent}
        aria-label={words.uploading(row.name)}
        sx={{
          height: 6,
          borderRadius: 3,
          bgcolor: 'dpp.neutral',
          '& .MuiLinearProgress-bar': { borderRadius: 3 },
        }}
      />
      <Box component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>
        {fmt.fileSize(row.size)}
      </Box>
    </Box>
  );
}
