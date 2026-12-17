import { z } from 'zod';
import { newPasswordSchema } from '../auth/auth.schemas.js';
import { searchTextSchema } from '../common/search.js';

/** The database allows the same (users_name_length). */
export const USER_LIMITS = { name: 100, email: 254 } as const;

const roleSchema = z
  .enum(['ADMIN', 'EDITOR'], 'Choose Administrator or Editor.')
  .describe(
    'ADMIN: everything, including users, the organization, categories and ' +
      'deleting products. EDITOR: create, edit and publish products; read analytics.',
  );

/** POST /users. An administrator sets the first password and shares it. */
export const createUserBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Enter their name.')
      .max(USER_LIMITS.name, `Use ${USER_LIMITS.name} characters or fewer.`)
      .meta({ example: 'Jonas Holm' }),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(USER_LIMITS.email, 'Enter a valid email address.')
      .pipe(z.email('Enter a valid email address.'))
      .describe('Stored lowercase. One account per email address.')
      .meta({ example: 'jonas.holm@nordvik.example' }),
    role: roleSchema,
    password: newPasswordSchema.describe(
      'Temporary password of at least 12 characters. Must be replaced before sign-in.',
    ),
  })
  .meta({ id: 'CreateUserRequest' });
export type CreateUserBody = z.infer<typeof createUserBodySchema>;

/** PATCH /users/:id. Send only what changes. */
export const updateUserBodySchema = z
  .object({
    role: roleSchema,
    isActive: z
      .boolean()
      .describe(
        'false deactivates: they can’t sign in, and their sessions end.',
      ),
    password: newPasswordSchema.describe(
      'A new password, to reset a forgotten one. Their sessions end.',
    ),
  })
  .partial()
  .meta({ id: 'UpdateUserRequest' });
export type UpdateUserBody = z.infer<typeof updateUserBodySchema>;

export const userSchema = z
  .object({
    id: z.uuid(),
    name: z.string().meta({ example: 'Marco Bianchi' }),
    email: z.string().meta({ example: 'marco.bianchi@nordvik.example' }),
    role: z.enum(['ADMIN', 'EDITOR']),
    isActive: z.boolean(),
    lastLoginAt: z.iso
      .datetime()
      .nullable()
      .describe('The last sign-in; null when they never signed in.'),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'User' });
export type UserView = z.infer<typeof userSchema>;

export const userListQuerySchema = z
  .object({
    q: searchTextSchema.describe(
      'Words to find, each in the name or email address ("mia nordvik").',
    ),
  })
  .meta({ id: 'UserListQuery' });
export type UserListQuery = z.infer<typeof userListQuerySchema>;

export const userListSchema = z
  .object({
    data: z
      .array(userSchema)
      .describe('Active users first, then deactivated ones; each by name.'),
  })
  .meta({ id: 'UserList' });
export type UserList = z.infer<typeof userListSchema>;
