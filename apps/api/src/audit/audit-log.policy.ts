import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../auth/authenticated-user.js';

/**
 * Who may read the organization's audit log: administrators only, as it covers
 * users and the organization, and shows where each change came from. Anyone
 * may read a product's own history (GET /products/{id}/history).
 */
@Policy()
export class AuditLogPolicy {
  read(user: AuthUser | null): boolean {
    return user?.role === 'ADMIN';
  }
}
