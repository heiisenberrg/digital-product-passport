import { type ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';
import type { Request } from 'express';

/**
 * Limits the public tracking routes (a QR scan, the page's view beacon) to 60
 * requests a minute per client IP (the "tracking" throttler, see AppModule),
 * so one client can't inflate a passport's views. Over it the beacon answers
 * 429 and a scan isn't recorded (ScanThrottlerGuard). `req.ip` is the visitor
 * behind the web app's proxy (TRUST_PROXY).
 */
@Injectable()
export class TrackingThrottlerGuard extends ThrottlerGuard {
  /** Only the "tracking" limit applies here, not sign-in's. */
  protected override handleRequest(
    request: ThrottlerRequest,
  ): Promise<boolean> {
    if (request.throttler.name !== 'tracking') return Promise.resolve(true);
    return super.handleRequest(request);
  }

  /** One count per IP for both routes: by default each route counts apart. */
  protected override generateKey(
    _context: ExecutionContext,
    tracker: string,
    name: string,
  ): string {
    return `${name}-${tracker}`;
  }

  protected override getErrorMessage(): Promise<string> {
    return Promise.resolve('Too many requests. Try again in a minute.');
  }
}

/** Scans let through over the limit, so not to be recorded. */
const uncounted = new WeakSet<Request>();

/**
 * The same limit on a QR scan, counted with the view beacon's. Over it, the
 * scan still goes on to the passport, only unrecorded: the person scanning
 * should see the passport, not an error.
 */
@Injectable()
export class ScanThrottlerGuard extends TrackingThrottlerGuard {
  protected override throwThrottlingException(
    context: ExecutionContext,
  ): Promise<void> {
    uncounted.add(context.switchToHttp().getRequest<Request>());
    return Promise.resolve();
  }
}

/** Whether this scan came over the limit (ScanThrottlerGuard let it through). */
export function overScanLimit(request: Request): boolean {
  return uncounted.has(request);
}
