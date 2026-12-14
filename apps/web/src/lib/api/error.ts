/**
 * The API's error format (RFC 9457 error responses), mirrored from
 * apps/api/src/common/http/error-response.ts.
 */
export interface FieldIssue {
  path: string;
  message: string;
}

export interface ErrorResponse {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance: string;
  requestId: string;
  code?: string;
  errors?: FieldIssue[];
}

export function isErrorResponse(value: unknown): value is ErrorResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ErrorResponse).status === 'number' &&
    typeof (value as ErrorResponse).title === 'string'
  );
}

/**
 * Thrown by `unwrap()` when the API answers with an error, so TanStack Query and
 * error boundaries see a real Error that still carries the error details.
 */
export class ApiError extends Error {
  readonly body: ErrorResponse;

  constructor(error: ErrorResponse) {
    super(error.detail ?? error.title);
    this.name = 'ApiError';
    this.body = error;
  }

  get status(): number {
    return this.body.status;
  }

  /** The message for one form field, e.g. `fieldError('email')`. */
  fieldError(path: string): string | undefined {
    return this.body.errors?.find((issue) => issue.path === path)?.message;
  }
}

/**
 * openapi-fetch returns `{ data, error, response }` instead of throwing. This turns
 * an error answer into an `ApiError` and returns the typed data otherwise.
 */
export function unwrap<T>(result: {
  data?: T;
  error?: unknown;
  response: Response;
}): T {
  if (result.error !== undefined || !result.response.ok) {
    const error = isErrorResponse(result.error)
      ? result.error
      : {
          type: 'about:blank',
          title: result.response.statusText || 'Request failed',
          status: result.response.status,
          instance: new URL(result.response.url, 'http://local').pathname,
          requestId: result.response.headers.get('x-request-id') ?? '',
        };
    throw new ApiError(error);
  }
  return result.data as T;
}
