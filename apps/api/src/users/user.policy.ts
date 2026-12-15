import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../auth/authenticated-user.js';

/** Who may see and manage the organization's users. */
@Policy()
export class UserPolicy {
  /** List, create, change roles, deactivate and reset passwords: administrators only. */
  manage(user: AuthUser | null): boolean {
    return user?.role === 'ADMIN';
  }
}
