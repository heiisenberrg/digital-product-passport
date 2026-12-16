import { AsyncLocalStorage } from 'node:async_hooks';
import { isIP } from 'node:net';
import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Observable } from 'rxjs';

/** Where a change came from: the request's id and the client's address. */
export interface RequestOrigin {
  /** The X-Request-Id (see logger.config.ts), as in the server log and error bodies. */
  requestId: string | null;
  /** Behind the web app's proxy, from X-Forwarded-For (TRUST_PROXY). */
  ipAddress: string | null;
}

const storage = new AsyncLocalStorage<Request>();

/**
 * Keeps the request at hand for everything its handler calls, so the audit log
 * can note where a change came from without every service passing the request
 * along. Nest runs the pipes and the handler inside `handle()`, which carries
 * the AsyncLocalStorage context through (see InterceptorsConsumer).
 */
@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context.switchToHttp().getRequest<Request>();
    return storage.run(request, () => next.handle());
  }
}

/** The current request's origin, or nulls outside one (the seed, a unit test). */
export function requestOrigin(): RequestOrigin {
  const request = storage.getStore();
  if (!request) return { requestId: null, ipAddress: null };
  // pino-http sets the id (genReqId) before any handler runs.
  const { id } = request as { id?: unknown };
  return {
    requestId: typeof id === 'string' ? id : null,
    ipAddress: clientAddress(request.ip),
  };
}

/**
 * A client address worth keeping, or null: an IPv4 client of an IPv6 socket
 * ("::ffff:93.44.18.201") is written as plain IPv4.
 */
export function clientAddress(ip: string | undefined): string | null {
  if (!ip) return null;
  const mapped = ip.toLowerCase().startsWith('::ffff:') ? ip.slice(7) : ip;
  if (isIP(mapped) === 4) return mapped;
  return isIP(ip) ? ip : null;
}
