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

/**
 * A refresh's answer. The new tokens are only in the cookies: a page script can
 * call refresh too, and must not get a token it can read.
 */
export const refreshResponseSchema = accessTokenSchema
  .pick({ expiresIn: true })
  .meta({ id: 'RefreshResponse' });
export type RefreshResponse = z.infer<typeof refreshResponseSchema>;

export const signInResponseSchema = accessTokenSchema
  .extend({ user: currentUserSchema })
  .meta({ id: 'SignInResponse' });
export type SignInResponse = z.infer<typeof signInResponseSchema>;

/** Passwords people choose: at least 12 characters, and no longer than sign-in accepts. */
export const PASSWORD_LIMITS = { min: 12, max: 1024 } as const;

/** A new password, set by its owner or by an administrator. Kept exactly as typed. */
export const newPasswordSchema = z
  .string()
  .min(PASSWORD_LIMITS.min, `Use at least ${PASSWORD_LIMITS.min} characters.`)
  .max(PASSWORD_LIMITS.max, `Use ${PASSWORD_LIMITS.max} characters or fewer.`);

/** POST /auth/first-password. Recheck the temporary credential on submission. */
export const firstPasswordBodySchema = signInBodySchema
  .extend({ newPassword: newPasswordSchema })
  .meta({ id: 'FirstPasswordRequest' });
export type FirstPasswordBody = z.infer<typeof firstPasswordBodySchema>;

/** PATCH /users/me/password. */
export const changePasswordBodySchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Enter your current password.')
      .max(PASSWORD_LIMITS.max),
    newPassword: newPasswordSchema,
  })
  .meta({ id: 'ChangePasswordRequest' });
export type ChangePasswordBody = z.infer<typeof changePasswordBodySchema>;
