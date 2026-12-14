import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../auth/authenticated-user.js';

/** Both roles create and edit products; only administrators delete them. */
@Policy()
export class ProductPolicy {
  delete(user: AuthUser | null): boolean {
    return user?.role === 'ADMIN';
  }
}
