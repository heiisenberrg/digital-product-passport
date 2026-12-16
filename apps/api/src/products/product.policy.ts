import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../auth/authenticated-user.js';

/**
 * Both roles create and edit products. Only administrators delete and
 * restore them, and see the deleted ones.
 */
@Policy()
export class ProductPolicy {
  delete(user: AuthUser | null): boolean {
    return isAdmin(user);
  }

  restore(user: AuthUser | null): boolean {
    return isAdmin(user);
  }
}

export function isAdmin(user: AuthUser | null): boolean {
  return user?.role === 'ADMIN';
}
