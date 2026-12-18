import type { UserRole } from '../../src/generated/prisma/client.js';

/** A person the seed creates, and the environment variable holding their first password. */
export interface SeedUser {
  name: string;
  email: string;
  role: UserRole;
  passwordEnv: 'SEED_ADMIN_PASSWORD' | 'SEED_EDITOR_PASSWORD';
}

/**
 * The local demo uses the same account names and emails as the hosted demo.
 * Each environment supplies its own passwords.
 */
export const SEED_USERS: readonly SeedUser[] = [
  {
    name: 'Nordvik Admin',
    email: 'admin@nordvik.io',
    role: 'ADMIN',
    passwordEnv: 'SEED_ADMIN_PASSWORD',
  },
  {
    name: 'Nordvik Editor',
    email: 'editor@nordvik.io',
    role: 'EDITOR',
    passwordEnv: 'SEED_EDITOR_PASSWORD',
  },
];
