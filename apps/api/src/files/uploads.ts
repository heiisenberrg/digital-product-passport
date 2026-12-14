import { randomUUID } from 'node:crypto';
import {
  applyDecorators,
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
  PayloadTooLargeException,
  SetMetadata,
  UnsupportedMediaTypeException,
  UseInterceptors,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FileInterceptor } from '@nestjs/platform-express';
import { StorageDisk, type StoredUpload, uploadToDisk } from '@nestjs/storage';
import { ApiConsumes } from '@nestjs/swagger';
import { catchError, type Observable } from 'rxjs';
import type { z } from 'zod';
import {
  RequestValidationException,
  type SchemaIssue,
} from '../common/http/request-validation.exception.js';

/** What one upload route accepts, and what it says when a file doesn't fit. */
export interface UploadRule {
  /** Types detected from the file's bytes; the client's claim is ignored. */
  contentTypes: readonly string[];
  maxBytes: number;
  /** Storage keys start with it: `images/…`. */
  keyPrefix: string;
  typeMessage: string;
  sizeMessage: string;
}

/** 1 MB = 1024 × 1024 bytes, as the editor shows sizes. */
const MB = 1024 * 1024;

/** Product pictures. SVG is never accepted: it can carry script. */
export const IMAGE_UPLOAD: UploadRule = {
  contentTypes: ['image/jpeg', 'image/png', 'image/webp'],
  maxBytes: 5 * MB,
  keyPrefix: 'images',
  typeMessage: 'Use a JPEG, PNG or WebP image.',
  sizeMessage: 'Images can be up to 5 MB.',
};

/** Certificates and product documents. */
export const PDF_UPLOAD: UploadRule = {
  contentTypes: ['application/pdf'],
  maxBytes: 20 * MB,
  keyPrefix: 'pdfs',
  typeMessage: 'Only PDF files are accepted.',
  sizeMessage: 'PDFs can be up to 20 MB.',
};

const UPLOAD_RULE = 'dpp:upload-rule';

/**
 * One file in the multipart field `file`, streamed straight into storage. Its
 * type is checked from the first bytes before anything is written (415), and
 * a file over the limit is refused with nothing kept (413). The handler gets
 * it with `@UploadedFile()`, and `parseUpload()` checks it is there.
 * If the request fails after the file was stored (a bad field, an unknown
 * product), the file is deleted again.
 */
export function Upload(rule: UploadRule): MethodDecorator {
  return applyDecorators(
    SetMetadata(UPLOAD_RULE, rule),
    UseInterceptors(
      // Outside the file interceptor, so it sees errors from both.
      DiscardFailedUpload,
      FileInterceptor('file', {
        storage: uploadToDisk({
          contentTypes: [...rule.contentTypes],
          key: (file) => `${rule.keyPrefix}/${randomUUID()}${file.extension}`,
        }),
        limits: {
          fileSize: rule.maxBytes,
          files: 1,
          fields: 5,
          fieldSize: 4096,
        },
      }),
    ),
    ApiConsumes('multipart/form-data'),
  );
}

/**
 * The uploaded file and the text fields sent with it, or a 400 listing every
 * error: no file, and each field at fault. The fields are checked here, not
 * with `@Body({ schema })`, so the OpenAPI document keeps the multipart body
 * that `@ApiBody` describes, file included.
 */
export function parseUpload<T>(
  file: StoredUpload | undefined,
  body: unknown,
  fields: z.ZodType<T>,
): { upload: StoredUpload; fields: T } {
  const parsed = fields.safeParse(body ?? {});
  const issues: SchemaIssue[] = parsed.success ? [] : [...parsed.error.issues];
  if (!file) {
    issues.unshift({ path: ['file'], message: 'Choose a file to upload.' });
  }
  if (!file || !parsed.success) throw new RequestValidationException(issues);
  return { upload: file, fields: parsed.data };
}

/** As `parseUpload`, for routes where sending a file is optional (an edit). */
export function parseOptionalUpload<T>(
  file: StoredUpload | undefined,
  body: unknown,
  fields: z.ZodType<T>,
): { upload: StoredUpload | undefined; fields: T } {
  const parsed = fields.safeParse(body ?? {});
  if (!parsed.success) {
    throw new RequestValidationException([...parsed.error.issues]);
  }
  return { upload: file, fields: parsed.data };
}

@Injectable()
export class DiscardFailedUpload implements NestInterceptor {
  constructor(
    private readonly disk: StorageDisk,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const rule = this.reflector.get<UploadRule | undefined>(
      UPLOAD_RULE,
      context.getHandler(),
    );
    const request = context
      .switchToHttp()
      .getRequest<{ file?: StoredUpload }>();
    return next.handle().pipe(
      catchError(async (error: unknown) => {
        const key = request.file?.key;
        // Best effort: an orphaned file is harmless, the error is what matters.
        if (key) await this.disk.delete(key).catch(() => undefined);
        throw rule ? reworded(error, rule) : error;
      }),
    );
  }
}

/** The storage engine's 413 and 415 say what's wrong in the API's own words. */
function reworded(error: unknown, rule: UploadRule): unknown {
  if (error instanceof UnsupportedMediaTypeException) {
    return new UnsupportedMediaTypeException(rule.typeMessage);
  }
  if (error instanceof PayloadTooLargeException) {
    return new PayloadTooLargeException(rule.sizeMessage);
  }
  return error;
}
