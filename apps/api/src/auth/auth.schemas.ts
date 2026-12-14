import { z } from 'zod';

/** POST /auth/login. The email is trimmed and lowercased before the lookup. */
export const signInBodySchema = z
  .object({
    email: z.email('Enter a valid email address.').max(254),
    password: z.string().min(1, 'Enter your password.').max(1024),
  })
  .meta({ id: 'SignInRequest' });
export type SignInBody = z.infer<typeof signInBodySchema>;

/** The signed-in user, as the back office shows them. */
export const currentUserSchema = z
  .object({
    id: z.uuid(),
    email: z.string(),
    name: z.string(),
    role: z.enum(['ADMIN', 'EDITOR']),
    organization: z.object({ id: z.uuid(), name: z.string() }),
  })
  .meta({ id: 'CurrentUser' });
export type CurrentUserProfile = z.infer<typeof currentUserSchema>;

/**
 * A new access token. Browsers also get it (and the refresh token) as httpOnly
 * cookies and can ignore the body; API clients and Swagger UI send it as a Bearer header.
 */
export const accessTokenSchema = z
  .object({
    accessToken: z.string(),
    /** Seconds until the access token expires. */
    expiresIn: z.number().int().positive(),
  })
  .meta({ id: 'AccessToken' });
export type AccessTokenResponse = z.infer<typeof accessTokenSchema>;

export const signInResponseSchema = accessTokenSchema
  .extend({ user: currentUserSchema })
  .meta({ id: 'SignInResponse' });
export type SignInResponse = z.infer<typeof signInResponseSchema>;
