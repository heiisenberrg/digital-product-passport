import { z } from 'zod';

/** Where signed-in users of the organization get a file: relative to the API's base URL. */
export function fileUrl(fileId: string): string {
  return `/files/${fileId}`;
}

/** A stored file, as the editor shows it. */
export const fileSummarySchema = z
  .object({
    id: z.uuid(),
    name: z
      .string()
      .describe('The file’s name on the uploader’s computer.')
      .meta({ example: 'arctic-trail-front.jpg' }),
    contentType: z
      .string()
      .describe('Detected from the file’s bytes.')
      .meta({ example: 'image/jpeg' }),
    sizeBytes: z.number().int().meta({ example: 1_677_721 }),
    url: z
      .string()
      .describe(
        'Relative to the API’s base URL. Served to signed-in users of the organization only.',
      )
      .meta({ example: '/files/0b6f1c64-3c1e-4f4a-9a43-6f0d2f6f1a2b' }),
  })
  .meta({ id: 'FileSummary' });
export type FileSummary = z.infer<typeof fileSummarySchema>;

/** The `files` columns a FileSummary needs, for Prisma selects. */
export const FILE_SUMMARY_FIELDS = {
  id: true,
  originalName: true,
  mimeType: true,
  sizeBytes: true,
} as const;

export function toFileSummary(file: {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}): FileSummary {
  return {
    id: file.id,
    name: file.originalName,
    contentType: file.mimeType,
    sizeBytes: file.sizeBytes,
    url: fileUrl(file.id),
  };
}
