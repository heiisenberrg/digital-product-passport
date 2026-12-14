import type { UserRole } from '../../src/generated/prisma/client.js';

/** A person the seed creates, and the environment variable holding their first password. */
export interface SeedUser {
  name: string;
  email: string;
  role: UserRole;
  passwordEnv: 'SEED_ADMIN_PASSWORD' | 'SEED_EDITOR_PASSWORD';
}

/**
 * The two people of the design: one of each role, so both can be tried.
 * Passwords never live in the code: the seed reads them from the environment.
 */
export const SEED_USERS: readonly SeedUser[] = [
  {
    name: 'Elena Rossi',
    email: 'elena.rossi@nordvik.example',
    role: 'ADMIN',
    passwordEnv: 'SEED_ADMIN_PASSWORD',
  },
  {
    name: 'Marco Bianchi',
    email: 'marco.bianchi@nordvik.example',
    role: 'EDITOR',
    passwordEnv: 'SEED_EDITOR_PASSWORD',
  },
];
