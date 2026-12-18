import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';

/**
 * Limits a public route that does real work for anyone, such as drawing a
 * passport's QR code, to 120 requests a minute per client address (the
 * "public" throttler, see AppModule), or the limit the route sets with
 * @Throttle (the passport and its files). Each route counts on its own.
 * Generous: a page asks for its QR code once, and its PDF once more. `req.ip`
 * is the visitor behind the web app (TRUST_PROXY); the web server's own
 * requests for a passport page or its PDF pass the visitor's address on.
 */
@Injectable()
export class PublicThrottlerGuard extends ThrottlerGuard {
  /** Only the "public" limit applies here. */
  protected override handleRequest(
    request: ThrottlerRequest,
  ): Promise<boolean> {
    if (request.throttler.name !== 'public') return Promise.resolve(true);
    return super.handleRequest(request);
  }

  protected override getErrorMessage(): Promise<string> {
    return Promise.resolve('Too many requests. Try again in a minute.');
  }
}
