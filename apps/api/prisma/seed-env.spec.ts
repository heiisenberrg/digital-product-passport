import { validateSeedEnv } from './seed-env.js';

describe('validateSeedEnv', () => {
  const env = {
    DATABASE_URL: 'postgresql://dpp:secret@localhost:5432/dpp',
    SEED_ADMIN_PASSWORD: 'admin-password-123',
    SEED_EDITOR_PASSWORD: 'editor-password-123',
  };

  it('needs no JWT_SECRET: the seed signs no tokens', () => {
    // Docker Compose passes an unset JWT_SECRET as empty.
    expect(validateSeedEnv({ ...env, JWT_SECRET: '' })).toMatchObject({
      DATABASE_URL: env.DATABASE_URL,
      APP_ORIGIN: 'http://localhost:3000',
      UPLOADS_DIR: 'uploads',
      SEED_ADMIN_PASSWORD: env.SEED_ADMIN_PASSWORD,
    });
  });

  it('lists each setting it needs that is missing or wrong', () => {
    expect(() => validateSeedEnv({ SEED_ADMIN_PASSWORD: 'short' })).toThrow(
      /^Invalid seed configuration:\n {2}- DATABASE_URL: .+\n {2}- SEED_ADMIN_PASSWORD: must be at least 12 characters\n {2}- SEED_EDITOR_PASSWORD: .+$/,
    );
  });

  it('refuses the published example passwords over https', () => {
    expect(() =>
      validateSeedEnv({
        ...env,
        APP_ORIGIN: 'https://dpp.example.com',
        SEED_EDITOR_PASSWORD: 'local-only-editor',
      }),
    ).toThrow(
      'Invalid seed configuration:\n  - SEED_EDITOR_PASSWORD: the published example value',
    );
  });
});
