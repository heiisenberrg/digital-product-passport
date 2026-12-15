import { validateEnv } from './env.schema.js';

const base = {
  DATABASE_URL: 'postgresql://dpp:password@localhost:5432/dpp',
  JWT_SECRET: 'local-only-jwt-secret-replace-before-deploying',
};

describe('validateEnv', () => {
  it('accepts the example JWT secret for a site on http (a laptop)', () => {
    const env = validateEnv({ ...base, APP_ORIGIN: 'http://localhost:3000' });

    expect(env.JWT_SECRET).toBe(base.JWT_SECRET);
  });

  it('refuses the example JWT secret for a site served over https', () => {
    expect(() =>
      validateEnv({ ...base, APP_ORIGIN: 'https://dpp.example.com' }),
    ).toThrow(/JWT_SECRET: is the published example value/);
  });

  it('accepts a secret of your own over https', () => {
    const env = validateEnv({
      ...base,
      APP_ORIGIN: 'https://dpp.example.com',
      JWT_SECRET: 'q3V9yXk0b8pT2mJr6wLh1sZc4nFd7aGe',
    });

    expect(env.APP_ORIGIN).toBe('https://dpp.example.com');
  });
});
