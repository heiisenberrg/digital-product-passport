import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from '../../generated/prisma/client.js';
import {
  DomainError,
  type DomainErrorKind,
  GoneError,
} from '../errors/domain-errors.js';
import {
  ERROR_MEDIA_TYPE,
  type ErrorResponse,
  ErrorType,
  statusTitle,
} from './error-response.js';
import { RequestValidationException } from './request-validation.exception.js';

type ErrorParts = Omit<ErrorResponse, 'instance' | 'requestId'>;

const DOMAIN_STATUS: Record<
  DomainErrorKind,
  { status: number; type: string; title: string }
> = {
  'not-found': {
    status: HttpStatus.NOT_FOUND,
    type: ErrorType.notFound,
    title: 'Not found.',
  },
  duplicate: {
    status: HttpStatus.CONFLICT,
    type: ErrorType.duplicate,
    title: 'This already exists.',
  },
  conflict: {
    status: HttpStatus.CONFLICT,
    type: ErrorType.conflict,
    title: 'This clashes with its current state.',
  },
  'business-rule': {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    type: ErrorType.businessRule,
    title: 'This breaks a business rule.',
  },
  forbidden: {
    status: HttpStatus.FORBIDDEN,
    type: ErrorType.forbidden,
    title: 'You are not allowed to do this.',
  },
  gone: {
    status: HttpStatus.GONE,
    type: ErrorType.gone,
    title: 'This is no longer available.',
  },
};

/**
 * The one place that turns any thrown error into an HTTP response.
 *
 * Registered globally (APP_FILTER), so every controller can just throw:
 * - our `DomainError`s map to 404 / 409 / 422 / 403 / 410;
 * - validation failures become 400 with one entry per field in `errors`;
 * - Prisma's "unique constraint" and "record not found" become 409 and 404,
 *   as a safety net for the cases a use case didn't handle itself;
 * - Nest's HTTP exceptions (401, 404 for unknown routes, 429 …) keep their status;
 * - anything else is a bug: a 500 with a generic message, and the stack goes to
 *   the log only, never to the client.
 */
@Catch()
export class ErrorResponseFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') throw exception;

    const http = host.switchToHttp();
    const request = http.getRequest<Request & { id?: unknown }>();
    const response = http.getResponse<Response>();

    // The client hung up mid-request (a cancelled upload, a closed tab): there
    // is no one to answer. The abort itself isn't a fault of ours to log as
    // one; any other error still is, with its stack.
    const clientGone = request.socket?.destroyed === true;
    if (clientGone && isAbort(exception)) {
      this.logger.log(
        `The client closed the connection before the answer (${errorMessage(exception)}).`,
      );
      return;
    }

    const error = this.toErrorParts(exception);
    if (error.status >= 500) {
      this.logger.error(exception);
    }

    if (clientGone || response.headersSent) return;

    const body: ErrorResponse = {
      ...error,
      instance: request.originalUrl.split('?')[0] ?? request.url,
      // Set by the logger middleware; absent only for requests refused before it ran.
      requestId: typeof request.id === 'string' ? request.id : '',
    };
    response.status(error.status).type(ERROR_MEDIA_TYPE).json(body);
  }

  private toErrorParts(exception: unknown): ErrorParts {
    if (exception instanceof RequestValidationException) {
      return {
        type: ErrorType.validationFailed,
        title: 'Your request has invalid fields.',
        status: HttpStatus.BAD_REQUEST,
        detail: 'Check the highlighted fields and try again.',
        errors: exception.issues,
      };
    }

    if (exception instanceof DomainError) {
      const mapped = DOMAIN_STATUS[exception.kind];
      const issues = 'issues' in exception ? exception.issues : undefined;
      const extensions =
        exception instanceof GoneError ? exception.extensions : {};
      return {
        ...extensions,
        ...mapped,
        detail: exception.message,
        ...(Array.isArray(issues) && issues.length > 0
          ? { errors: issues }
          : {}),
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const fromPrisma = fromPrismaError(exception);
      if (fromPrisma) return fromPrisma;
    }

    if (exception instanceof HttpException) {
      return fromHttpException(exception);
    }

    return {
      type: ErrorType.internal,
      title: statusTitle(HttpStatus.INTERNAL_SERVER_ERROR),
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      detail: 'Something went wrong on our side. Please try again.',
    };
  }
}

function fromHttpException(exception: HttpException): ErrorParts {
  const status = exception.getStatus();
  const response = exception.getResponse();
  const message =
    typeof response === 'string'
      ? response
      : (response as { message?: unknown }).message;
  const detail = Array.isArray(message)
    ? message.join(' ')
    : typeof message === 'string'
      ? message
      : undefined;

  return {
    type: 'about:blank',
    title: statusTitle(status),
    status,
    // A 5xx message may describe internals: don't echo it.
    ...(detail && status < 500 ? { detail } : {}),
    ...(exception.errorCode ? { code: exception.errorCode } : {}),
  };
}

/**
 * P2002: a unique constraint failed (e.g. two products with the same SKU + serial).
 * P2025: an update or delete matched no row.
 * Use cases should catch these to give a precise message; this is the fallback.
 */
function fromPrismaError(
  error: Prisma.PrismaClientKnownRequestError,
): ErrorParts | undefined {
  switch (error.code) {
    case 'P2002':
      return {
        type: ErrorType.duplicate,
        title: 'This already exists.',
        status: HttpStatus.CONFLICT,
        detail: 'A record with these values already exists.',
      };
    case 'P2025':
      return {
        type: ErrorType.notFound,
        title: 'Not found.',
        status: HttpStatus.NOT_FOUND,
        detail: 'The record no longer exists.',
      };
    default:
      return undefined;
  }
}

/**
 * What a request fails with when its client hangs up: multer's errors for an
 * upload cut short, or the request stream's when the socket is reset.
 */
function isAbort(exception: unknown): boolean {
  if (!(exception instanceof Error)) return false;
  return (
    exception.message === 'Request aborted' ||
    exception.message === 'Request closed' ||
    (exception as NodeJS.ErrnoException).code === 'ECONNRESET'
  );
}

function errorMessage(exception: unknown): string {
  return exception instanceof Error ? exception.message : String(exception);
}
