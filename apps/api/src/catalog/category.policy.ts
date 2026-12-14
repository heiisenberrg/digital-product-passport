import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../auth/authenticated-user.js';

/** Who may change the category list. Everyone signed in may read it (product editor picker). */
@Policy()
export class CategoryPolicy {
  /** Add, rename and archive: administrators only. */
  manage(user: AuthUser | null): boolean {
    return user?.role === 'ADMIN';
  }
}
