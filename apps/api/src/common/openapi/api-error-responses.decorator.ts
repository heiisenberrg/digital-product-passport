import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { errorResponseSchema } from '../http/error-response.js';

const DESCRIPTIONS = {
  400: 'Invalid input: `errors` lists each field at fault.',
  401: 'Not signed in, or the session expired.',
  403: 'Signed in, but not allowed to do this.',
  404: 'Not found (or it belongs to another organization).',
  409: 'Already exists, or clashes with its current state.',
  410: 'Gone: it existed but was withdrawn.',
  413: 'The file is larger than this upload allows.',
  415: 'The file’s content isn’t an accepted type (checked from its bytes).',
  422: 'Breaks a business rule: `errors` lists the fields at fault.',
  429: 'Too many requests: wait and try again.',
} as const;

/**
 * Documents the error responses of an endpoint, all with the ErrorResponse schema:
 * `@ApiErrorResponses(400, 404)`.
 */
export function ApiErrorResponses(
  ...statuses: (keyof typeof DESCRIPTIONS)[]
): MethodDecorator & ClassDecorator {
  return applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({
        status,
        description: DESCRIPTIONS[status],
        standardSchema: errorResponseSchema,
      }),
    ),
  );
}
