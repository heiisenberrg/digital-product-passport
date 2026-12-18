import { expect, test } from '@playwright/test';

// Signed out: these are a stranger's requests.
test.use({ storageState: { cookies: [], origins: [] } });

/**
 * The web app adds the address that reached it to X-Forwarded-For, and the API
 * believes that hop only (TRUST_PROXY=1): an address a client makes up is
 * ignored. Sign-in allows 5 tries a minute per address and email, so six tries
 * under six made-up addresses still meet the limit. An email of its own keeps
 * the count apart from every other test's.
 */
test('a made-up X-Forwarded-For does not get round the sign-in limit', async ({
  request,
}) => {
  const email = `limit-${Date.now()}@example.test`;
  const statuses: number[] = [];
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    const response = await request.post('/api/auth/login', {
      data: { email, password: 'not the password' },
      headers: { 'X-Forwarded-For': `198.51.100.${attempt}` },
    });
    statuses.push(response.status());
  }
  expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
});

/**
 * Every page says no other site may show it in a frame, and more (see
 * SECURITY_HEADERS in next.config.ts). The API's answers, under /api, keep
 * helmet's headers, not a second set.
 */
test('pages forbid framing and sniffing; API answers keep their own', async ({
  request,
}) => {
  for (const path of ['/login', '/status']) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    expect(headers['content-security-policy'], path).toContain(
      "frame-ancestors 'none'",
    );
    expect(headers['x-frame-options'], path).toBe('DENY');
    expect(headers['x-content-type-options'], path).toBe('nosniff');
    expect(headers['referrer-policy'], path).toBe(
      'strict-origin-when-cross-origin',
    );
  }

  const api = await request.get('/api/health');
  const policies = api
    .headersArray()
    .filter(({ name }) => name.toLowerCase() === 'content-security-policy');
  expect(policies).toHaveLength(1);
  expect(policies[0]?.value).toContain("default-src 'self'");
});

test('the seeded editor can sign in directly and cannot list users', async ({
  request,
}) => {
  const password = process.env['SEED_EDITOR_PASSWORD'];
  test.skip(!password, 'Set SEED_EDITOR_PASSWORD to check the seeded editor.');
  const login = await request.post('/api/auth/login', {
    data: { email: 'editor@nordvik.io', password },
  });
  expect(login.status()).toBe(200);
  expect(await login.json()).toMatchObject({ user: { role: 'EDITOR' } });
  expect((await request.get('/api/dashboard')).status()).toBe(200);
  expect((await request.get('/api/users')).status()).toBe(403);
  expect((await request.post('/api/auth/logout')).status()).toBe(204);
});
