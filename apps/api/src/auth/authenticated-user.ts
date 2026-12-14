import type { UserRole } from '../generated/prisma/client.js';

/**
 * The signed-in user, as `@CurrentUser()` gives it to a handler and a policy.
 * Loaded from the database on every request (not read from the token), so a role
 * change or a deactivation takes effect at once.
 */
export interface AuthUser {
  id: string;
  organizationId: string;
  email: string;
  name: string;
  role: UserRole;
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
  }
}
