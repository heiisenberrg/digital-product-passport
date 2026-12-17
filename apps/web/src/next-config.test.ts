import { describe, expect, it } from 'vitest';
import nextConfig from '../next.config';

describe('next.config headers', () => {
  it('asks for the platform version on passport pages, to tell Windows 11 from 10', async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const passport = rules.find((rule) => rule.source === '/passport/:path*');

    expect(passport?.headers ?? []).toContainEqual({
      key: 'Accept-CH',
      value: 'Sec-CH-UA-Platform-Version',
    });
  });
});
