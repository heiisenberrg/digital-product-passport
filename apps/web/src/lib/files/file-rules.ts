import { createElement, Fragment, type ReactNode } from 'react';
import { ApiText } from '@/components/feedback/ApiText';
import { formatsFor } from '@/i18n/format';
import type { Locale } from '@/i18n/locale';
import { messagesFor } from '@/i18n/messages';
import { ApiError } from '@/lib/api/error';

/** What an upload area takes: the API's own limits (apps/api files/uploads.ts). */
export interface FileRule {
  /** Which words describe it: `files.image` or `files.pdf` in the word file. */
  kind: 'image' | 'pdf';
  /** The MIME types the API accepts. */
  types: readonly string[];
  /** The same, by extension, for files the browser gives no type. */
  extensions: RegExp;
  maxBytes: number;
  /** For the file picker's `accept`. */
  accept: string;
  /** "JPEG, PNG or WebP up to 5 MB" (English; DropZone shows the language's). */
  hint: string;
  /** "only JPEG, PNG or WebP images are accepted". */
  wrongType: string;
  /** "images can be up to 5 MB". */
  tooLarge: string;
}

const MB = 1024 * 1024;

/** The rules' English, kept on the rules for the callers that read it. */
const ENGLISH = messagesFor('en').shell.files;

export const IMAGE_RULE: FileRule = {
  kind: 'image',
  types: ['image/jpeg', 'image/png', 'image/webp'],
  extensions: /\.(jpe?g|png|webp)$/i,
  maxBytes: 5 * MB,
  accept: 'image/jpeg,image/png,image/webp',
  hint: ENGLISH.image.hint,
  wrongType: ENGLISH.image.wrongType,
  tooLarge: ENGLISH.image.tooLarge,
};

export const PDF_RULE: FileRule = {
  kind: 'pdf',
  types: ['application/pdf'],
  extensions: /\.pdf$/i,
  maxBytes: 20 * MB,
  accept: 'application/pdf,.pdf',
  hint: ENGLISH.pdf.hint,
  wrongType: ENGLISH.pdf.wrongType,
  tooLarge: ENGLISH.pdf.tooLarge,
};

const isSvg = (file: File) =>
  file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);

/**
 * Why a chosen or dropped file can't be uploaded, in the design's words, or
 * null. The API checks the bytes again; this only saves a pointless upload.
 * In English unless `locale` says otherwise.
 */
export function fileError(
  file: File,
  rule: FileRule,
  locale: Locale = 'en',
): string | null {
  const words = messagesFor(locale).shell.files;
  if (rule === IMAGE_RULE && isSvg(file)) {
    return words.svgRefused(file.name);
  }
  const typed =
    rule.types.includes(file.type) ||
    (file.type === '' && rule.extensions.test(file.name));
  if (!typed) return words.typeRefused(file.name, words[rule.kind].wrongType);
  if (file.size > rule.maxBytes) {
    return words.sizeRefused(
      file.name,
      formatsFor(locale).fileSize(file.size),
      words[rule.kind].tooLarge,
    );
  }
  return null;
}

/**
 * Why the API refused a file: a 415 is a file that only looks like the right
 * type (its bytes say otherwise), a 413 one that is too large. In English
 * unless `locale` says otherwise; the API's own reason stays as it wrote it,
 * in English, marked so (ApiText) for screen readers on an Italian page.
 */
export function refusalOf(
  file: File,
  rule: FileRule,
  error: unknown,
  locale: Locale = 'en',
): ReactNode {
  const words = messagesFor(locale).shell.files;
  if (!(error instanceof ApiError)) {
    return words.notUploaded(file.name);
  }
  if (error.status === 415) {
    return words.typeRefused(file.name, words[rule.kind].wrongType);
  }
  if (error.status === 413) {
    return words.sizeRefused(
      file.name,
      formatsFor(locale).fileSize(file.size),
      words[rule.kind].tooLarge,
    );
  }
  return createElement(
    Fragment,
    null,
    `${file.name}: `,
    createElement(ApiText, null, error.fieldError('file') ?? error.message),
  );
}

/** Whether an upload ended because someone pressed Cancel. */
export function isCancelled(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
