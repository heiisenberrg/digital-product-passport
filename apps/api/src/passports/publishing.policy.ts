import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../auth/authenticated-user.js';
import { isAdmin } from '../products/product.policy.js';

/** Both roles publish; only administrators take a passport offline. */
@Policy()
export class PublishingPolicy {
  unpublish(user: AuthUser | null): boolean {
    return isAdmin(user);
  }
}
