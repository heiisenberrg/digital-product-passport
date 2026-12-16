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

  it('runs without Redis when REDIS_URL is unset or empty', () => {
    expect(validateEnv(base).REDIS_URL).toBeUndefined();
    expect(validateEnv({ ...base, REDIS_URL: '' }).REDIS_URL).toBeUndefined();
  });

  it('accepts a redis:// or rediss:// URL, and nothing else', () => {
    expect(
      validateEnv({ ...base, REDIS_URL: 'redis://localhost:6379' }).REDIS_URL,
    ).toBe('redis://localhost:6379');
    expect(
      validateEnv({ ...base, REDIS_URL: 'rediss://cache.example.com:6380' })
        .REDIS_URL,
    ).toBe('rediss://cache.example.com:6380');
    expect(() =>
      validateEnv({ ...base, REDIS_URL: 'http://localhost:6379' }),
    ).toThrow(/REDIS_URL/);
  });
});
