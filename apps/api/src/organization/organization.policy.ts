import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../auth/authenticated-user.js';

/** Who may change the organization's profile. Everyone signed in may read it. */
@Policy()
export class OrganizationPolicy {
  /** Name, website, brand colour, time zone and logo: administrators only. */
  manage(user: AuthUser | null): boolean {
    return user?.role === 'ADMIN';
  }
}
