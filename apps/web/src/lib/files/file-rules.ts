import { ApiError } from '@/lib/api/error';
import { formatFileSize } from '@/lib/format/number';

/** What an upload area takes: the API's own limits (apps/api files/uploads.ts). */
export interface FileRule {
  /** The MIME types the API accepts. */
  types: readonly string[];
  /** The same, by extension, for files the browser gives no type. */
  extensions: RegExp;
  maxBytes: number;
  /** For the file picker's `accept`. */
  accept: string;
  /** "JPEG, PNG or WebP up to 5 MB". */
  hint: string;
  /** "only JPEG, PNG or WebP images are accepted". */
  wrongType: string;
  /** "images can be up to 5 MB". */
  tooLarge: string;
}

const MB = 1024 * 1024;

export const IMAGE_RULE: FileRule = {
  types: ['image/jpeg', 'image/png', 'image/webp'],
  extensions: /\.(jpe?g|png|webp)$/i,
  maxBytes: 5 * MB,
  accept: 'image/jpeg,image/png,image/webp',
  hint: 'JPEG, PNG or WebP up to 5 MB',
  wrongType: 'only JPEG, PNG or WebP images are accepted',
  tooLarge: 'images can be up to 5 MB',
};

export const PDF_RULE: FileRule = {
  types: ['application/pdf'],
  extensions: /\.pdf$/i,
  maxBytes: 20 * MB,
  accept: 'application/pdf,.pdf',
  hint: 'PDF up to 20 MB',
  wrongType: 'only PDF files are accepted',
  tooLarge: 'PDFs can be up to 20 MB',
};

const isSvg = (file: File) =>
  file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);

/**
 * Why a chosen or dropped file can't be uploaded, in the design's words, or
 * null. The API checks the bytes again; this only saves a pointless upload.
 */
export function fileError(file: File, rule: FileRule): string | null {
  if (rule === IMAGE_RULE && isSvg(file)) {
    return `${file.name}: SVG isn’t accepted.`;
  }
  const typed =
    rule.types.includes(file.type) ||
    (file.type === '' && rule.extensions.test(file.name));
  if (!typed) return `${file.name}: ${rule.wrongType}.`;
  if (file.size > rule.maxBytes) {
    return `${file.name} is ${formatFileSize(file.size)}; ${rule.tooLarge}.`;
  }
  return null;
}

/**
 * Why the API refused a file: a 415 is a file that only looks like the right
 * type (its bytes say otherwise), a 413 one that is too large.
 */
export function refusalOf(file: File, rule: FileRule, error: unknown): string {
  if (!(error instanceof ApiError)) {
    return `${file.name}: it couldn’t be uploaded.`;
  }
  if (error.status === 415) return `${file.name}: ${rule.wrongType}.`;
  if (error.status === 413) {
    return `${file.name} is ${formatFileSize(file.size)}; ${rule.tooLarge}.`;
  }
  return `${file.name}: ${error.fieldError('file') ?? error.message}`;
}

/** Whether an upload ended because someone pressed Cancel. */
export function isCancelled(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
