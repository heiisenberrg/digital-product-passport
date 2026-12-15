import { STATUS_CODES } from 'node:http';
import { z } from 'zod';

/**
 * Every error the API sends has this shape: RFC 9457 "Problem Details for HTTP APIs",
 * served as `application/problem+json`.
 *
 * - `type` identifies the kind of error. Clients branch on it, never on `detail`.
 *   Our own kinds are URNs (`urn:dpp:error:validation-failed`); plain HTTP errors
 *   use `about:blank`, which per the RFC means "nothing beyond the status code".
 * - `title` is the same for every occurrence of a type; `detail` explains this one.
 * - `requestId` matches the `X-Request-Id` header and the server log line, so a user's
 *   screenshot of an error can be traced to the exact request.
 */
export const fieldIssueSchema = z
  .object({
    path: z.string().meta({ example: 'email' }),
    message: z.string().meta({ example: 'Enter a valid email address.' }),
  })
  .meta({ id: 'FieldIssue' });

export const errorResponseSchema = z
  .object({
    type: z.string().meta({ example: 'urn:dpp:error:validation-failed' }),
    title: z.string().meta({ example: 'Your request has invalid fields.' }),
    status: z.number().int().meta({ example: 400 }),
    detail: z.string().optional(),
    instance: z.string().meta({ example: '/auth/login' }),
    requestId: z
      .string()
      .meta({ example: '7f9c2b1e-4d1a-4c3e-9a51-2c0d8e6b1f20' }),
    code: z
      .string()
      .optional()
      .describe('Machine-readable reason, when the type alone is not enough.'),
    errors: z
      .array(fieldIssueSchema)
      .optional()
      .describe(
        'The fields at fault, for validation and business-rule errors.',
      ),
  })
  .meta({ id: 'ErrorResponse' });

export type ErrorResponse = z.infer<typeof errorResponseSchema>;

export const ERROR_MEDIA_TYPE = 'application/problem+json';

/** Our own error types. Anything else is `about:blank`. */
export const ErrorType = {
  validationFailed: 'urn:dpp:error:validation-failed',
  notFound: 'urn:dpp:error:not-found',
  duplicate: 'urn:dpp:error:duplicate',
  conflict: 'urn:dpp:error:conflict',
  businessRule: 'urn:dpp:error:business-rule',
  forbidden: 'urn:dpp:error:forbidden',
  gone: 'urn:dpp:error:gone',
  internal: 'urn:dpp:error:internal',
} as const;

/** "Not Found", "Unprocessable Entity", … */
export function statusTitle(status: number): string {
  return STATUS_CODES[status] ?? 'Error';
}
