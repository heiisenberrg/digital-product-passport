import type { ArgumentsHost } from '@nestjs/common';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import {
  BusinessRuleError,
  ConflictError,
  DuplicateError,
  ForbiddenError,
  GoneError,
  NotFoundError,
} from '../errors/domain-errors.js';
import { ErrorResponseFilter } from './error-response.filter.js';
import { RequestValidationException } from './request-validation.exception.js';

/** A fake HTTP context: records what the filter sends. */
function httpHost({ clientGone = false } = {}) {
  const sent: { status?: number; type?: string; body?: unknown } = {};
  const response = {
    headersSent: false,
    status(code: number) {
      sent.status = code;
      return this;
    },
    type(value: string) {
      sent.type = value;
      return this;
    },
    json(body: unknown) {
      sent.body = body;
      return this;
    },
  };
  const request = {
    id: 'req-1',
    originalUrl: '/products/42?x=1',
    url: '/products/42',
    socket: { destroyed: clientGone },
  };
  const host = {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
  return { host, sent };
}

describe('ErrorResponseFilter', () => {
  const filter = new ErrorResponseFilter();
  // The filter logs 5xx errors; keep the expected one out of the test output.
  vi.spyOn(
    (filter as unknown as { logger: { error: () => void } }).logger,
    'error',
  ).mockImplementation(() => undefined);

  it.each([
    [
      new NotFoundError('Product'),
      404,
      'urn:dpp:error:not-found',
      'Product not found.',
    ],
    [
      new DuplicateError('SKU taken.'),
      409,
      'urn:dpp:error:duplicate',
      'SKU taken.',
    ],
    [
      new ConflictError('Not published.'),
      409,
      'urn:dpp:error:conflict',
      'Not published.',
    ],
    [
      new BusinessRuleError('Too much.'),
      422,
      'urn:dpp:error:business-rule',
      'Too much.',
    ],
    [new ForbiddenError('No.'), 403, 'urn:dpp:error:forbidden', 'No.'],
    [new GoneError('Withdrawn.'), 410, 'urn:dpp:error:gone', 'Withdrawn.'],
  ])('maps %o to %i', (error, status, type, detail) => {
    const { host, sent } = httpHost();

    filter.catch(error, host);

    expect(sent.status).toBe(status);
    expect(sent.type).toBe('application/problem+json');
    expect(sent.body).toMatchObject({
      type,
      status,
      detail,
      instance: '/products/42',
      requestId: 'req-1',
    });
  });

  it('adds a gone error’s extra members, never over the standard ones', () => {
    const { host, sent } = httpHost();

    filter.catch(
      new GoneError('This passport was withdrawn.', {
        passport: { publicId: 'p-1', withdrawnOn: '2026-12-12' },
        status: 200,
      }),
      host,
    );

    expect(sent.status).toBe(410);
    expect(sent.body).toMatchObject({
      type: 'urn:dpp:error:gone',
      status: 410,
      detail: 'This passport was withdrawn.',
      passport: { publicId: 'p-1', withdrawnOn: '2026-12-12' },
    });
  });

  it('lists the fields of a business-rule error', () => {
    const { host, sent } = httpHost();

    filter.catch(
      new BusinessRuleError('Materials exceed 100 %.', [
        { path: 'materials', message: 'Total is 120 %.' },
      ]),
      host,
    );

    expect(sent.body).toMatchObject({
      errors: [{ path: 'materials', message: 'Total is 120 %.' }],
    });
  });

  it('turns validation issues into one error per field', () => {
    const { host, sent } = httpHost();

    filter.catch(
      new RequestValidationException([
        { message: 'Required', path: ['email'] },
        { message: 'Too small', path: ['materials', 2, { key: 'percentage' }] },
      ]),
      host,
    );

    expect(sent.status).toBe(400);
    expect(sent.body).toMatchObject({
      type: 'urn:dpp:error:validation-failed',
      errors: [
        { path: 'email', message: 'Required' },
        { path: 'materials.2.percentage', message: 'Too small' },
      ],
    });
  });

  it('keeps the status and message of Nest HTTP exceptions', () => {
    const { host, sent } = httpHost();

    filter.catch(new UnauthorizedException('Invalid credentials.'), host);

    expect(sent.status).toBe(401);
    expect(sent.body).toMatchObject({
      type: 'about:blank',
      title: 'Unauthorized',
      detail: 'Invalid credentials.',
    });
  });

  it('passes on an error code carried by an HTTP exception', () => {
    const { host, sent } = httpHost();

    filter.catch(
      new NotFoundException('Gone.', { errorCode: 'product_missing' }),
      host,
    );

    expect(sent.body).toMatchObject({ code: 'product_missing' });
  });

  it.each([
    ['P2002', 409, 'urn:dpp:error:duplicate'],
    ['P2025', 404, 'urn:dpp:error:not-found'],
  ])('maps Prisma %s to %i', (code, status, type) => {
    const { host, sent } = httpHost();

    filter.catch(
      new Prisma.PrismaClientKnownRequestError('db says no', {
        code,
        clientVersion: Prisma.prismaVersion.client,
      }),
      host,
    );

    expect(sent.status).toBe(status);
    expect(sent.body).toMatchObject({ type });
  });

  /** The filter's logger, its error and info lines watched from here on. */
  function watchLogger() {
    const logger = (
      filter as unknown as { logger: { error: () => void; log: () => void } }
    ).logger;
    const error = vi.spyOn(logger, 'error');
    const log = vi.spyOn(logger, 'log').mockImplementation(() => undefined);
    error.mockClear();
    log.mockClear();
    return { error, log };
  }

  it.each([
    // What multer throws when an upload is cancelled, …
    new Error('Request aborted'),
    new Error('Request closed'),
    // … and what the request's stream fails with when its socket is reset.
    Object.assign(new Error('aborted'), { code: 'ECONNRESET' }),
  ])(
    'neither answers nor logs an error when the client has hung up (%s)',
    (abort) => {
      const { host, sent } = httpHost({ clientGone: true });
      const { error, log } = watchLogger();

      filter.catch(abort, host);

      expect(sent.status).toBeUndefined();
      expect(error).not.toHaveBeenCalled();
      expect(log).toHaveBeenCalledWith(
        `The client closed the connection before the answer (${abort.message}).`,
      );
    },
  );

  it('still logs a fault, with its stack, once the client has hung up', () => {
    const { host, sent } = httpHost({ clientGone: true });
    const { error, log } = watchLogger();
    // A slow request whose caller gave up, then the database failed.
    const fault = new Error('Connection to the database lost');

    filter.catch(fault, host);

    expect(sent.status).toBeUndefined();
    expect(error).toHaveBeenCalledWith(fault);
    expect(log).not.toHaveBeenCalled();
  });

  it('hides the details of unexpected errors behind a 500', () => {
    const { host, sent } = httpHost();

    filter.catch(new Error('password=hunter2 leaked in a stack'), host);

    expect(sent.status).toBe(500);
    expect(JSON.stringify(sent.body)).not.toContain('hunter2');
    expect(sent.body).toMatchObject({ type: 'urn:dpp:error:internal' });
  });
});
