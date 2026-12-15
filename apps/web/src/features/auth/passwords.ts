/** The API's rule for new passwords (auth.schemas.ts): at least 12 characters. */
export const PASSWORD_MIN = 12;

/** The API's message when a new password is too short, or undefined when it's long enough. */
export function passwordError(password: string): string | undefined {
  return password.length < PASSWORD_MIN
    ? `Use at least ${PASSWORD_MIN} characters.`
    : undefined;
}
