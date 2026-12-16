import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { concatMap, type Observable } from 'rxjs';
import type { AuthUser } from '../auth/authenticated-user.js';
import { CacheService } from './cache.service.js';

const READS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * After a signed-in person's change succeeds (any POST, PUT, PATCH or DELETE
 * that answers), their organization's cached reads become stale: the
 * dashboard, analytics and public passports. It runs once the handler has
 * returned, so after the change's transaction committed, and before the
 * answer is sent, so the next read already sees the change. A refused change
 * changes nothing; anonymous requests (scans, sign-in) don't count.
 */
@Injectable()
export class CacheRevisionInterceptor implements NestInterceptor {
  constructor(private readonly cache: CacheService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http' || !this.cache.enabled) {
      return next.handle();
    }
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser | null }>();
    const organizationId = request.user?.organizationId;
    if (READS.has(request.method) || !organizationId) return next.handle();
    return next.handle().pipe(
      concatMap(async (value: unknown) => {
        await this.cache.touch(organizationId);
        return value;
      }),
    );
  }
}
