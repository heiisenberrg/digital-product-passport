import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Params } from 'nestjs-pino';
import type { Env } from './env.schema.js';

/** A caller-supplied request id is kept only if it looks like one (no log injection). */
const REQUEST_ID = /^[\w-]{1,100}$/;

/**
 * Structured JSON logs (pino), one line per request, each with a request id.
 *
 * - The id comes from the caller's `X-Request-Id` when it sends a sane one (the web
 *   server can pass its own, so one id follows a page render through both apps),
 *   otherwise a fresh UUID. It is echoed back in the `X-Request-Id` response header
 *   and in every error body (`requestId`).
 * - Only method, URL and status are logged: no headers, so cookies and
 *   `Authorization` tokens can never end up in a log file.
 * - In development the lines are pretty-printed; in tests logging is silenced.
 */
export function loggerConfig(env: Pick<Env, 'NODE_ENV' | 'LOG_LEVEL'>): Params {
  return {
    pinoHttp: {
      level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
      genReqId: (request: IncomingMessage, response: ServerResponse) => {
        const incoming = request.headers['x-request-id'];
        const id =
          typeof incoming === 'string' && REQUEST_ID.test(incoming)
            ? incoming
            : randomUUID();
        response.setHeader('X-Request-Id', id);
        return id;
      },
      serializers: {
        req: (request: { id: unknown; method: string; url: string }) => ({
          id: request.id,
          method: request.method,
          url: request.url,
        }),
        res: (response: { statusCode: number }) => ({
          statusCode: response.statusCode,
        }),
      },
      customLogLevel: (_request, response, error) => {
        if (error || response.statusCode >= 500) return 'error';
        if (response.statusCode >= 400) return 'warn';
        return 'info';
      },
      // Docker calls /health every few seconds. Its failures are logged by the
      // health controller itself, so the request lines would only be noise.
      autoLogging: { ignore: (request) => request.url === '/health' },
      ...(env.NODE_ENV === 'development'
        ? {
            transport: {
              target: 'pino-pretty',
              options: { singleLine: true, translateTime: 'HH:MM:ss.l' },
            },
          }
        : {}),
    },
  };
}
