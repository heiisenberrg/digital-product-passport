import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { StorageDisk, type StoredUpload } from '@nestjs/storage';
import type { AuthUser } from '../auth/authenticated-user.js';
import { NotFoundError } from '../common/errors/domain-errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** The longest file name kept (the database allows 255). */
const NAME_MAX = 255;

/**
 * Uploaded files' metadata. The bytes are in storage; a `files` row says what
 * they are. Rows are never changed or deleted (see the File model).
 */
@Injectable()
export class FilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly disk: StorageDisk,
  ) {}

  /**
   * The `files` row for a stored upload, for the caller to save in its own
   * transaction. Reads the stored bytes to hash them, so call it before the
   * transaction starts.
   */
  async newFile(
    user: AuthUser,
    upload: StoredUpload,
  ): Promise<Prisma.FileUncheckedCreateInput> {
    const bytes = await this.disk.getBuffer(upload.key);
    return {
      organizationId: user.organizationId,
      storageKey: upload.key,
      originalName: displayName(upload.originalname, upload.key),
      mimeType: upload.contentType,
      sizeBytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      uploadedById: user.id,
    };
  }

  /** One of the organization's files, to serve. Another organization's is a 404. */
  async find(
    organizationId: string,
    fileId: string,
  ): Promise<{ storageKey: string; originalName: string }> {
    const file = await this.prisma.file.findFirst({
      where: { id: fileId, organizationId },
      select: { storageKey: true, originalName: true },
    });
    if (!file) throw new NotFoundError('File');
    return file;
  }
}

/**
 * The client's file name, made safe to show and to send back in downloads:
 * multipart names arrive as Latin-1, some browsers send a whole path, and the
 * name may be blank or very long. Falls back to the storage key's last part.
 */
export function displayName(original: string, key: string): string {
  const utf8 = Buffer.from(original, 'latin1').toString('utf8');
  // A lone invalid byte means it wasn't UTF-8 after all: keep it as sent.
  const decoded = utf8.includes('\uFFFD') ? original : utf8;
  const base = decoded.split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  const clean = base.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  const name = clean || key.split('/').pop() || 'file';
  // Code points, as Postgres's char_length counts them.
  return Array.from(name).slice(0, NAME_MAX).join('');
}
