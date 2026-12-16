import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import {
  cookieValue,
  createOrganization,
  createUser,
  setCookie,
  TEST_PASSWORD,
  testClientAddress,
} from './support/fixtures.js';

describe('Auth (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let organization: { id: string; name: string };

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    organization = await createOrganization(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  const signIn = (
    email: string,
    password = TEST_PASSWORD,
    address = testClientAddress(),
  ) =>
    request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Forwarded-For', address)
      .send({ email, password });

  /** Signs a new user in; returns them and the two cookie values. */
  async function signedIn(role: 'ADMIN' | 'EDITOR' = 'EDITOR') {
    const user = await createUser(prisma, organization.id, { role });
    const response = await signIn(user.email).expect(200);
    return {
      user,
      body: response.body as { accessToken: string },
      access: cookieValue(response, 'access_token')!,
      refresh: cookieValue(response, 'refresh_token')!,
    };
  }

  const refreshWith = (refreshToken: string) =>
    request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', `refresh_token=${refreshToken}`);

  describe('POST /auth/login', () => {
    it('signs in: returns the user and sets both cookies httpOnly', async () => {
      const user = await createUser(prisma, organization.id, { role: 'ADMIN' });

      const response = await signIn(user.email).expect(200);

      expect(response.body).toEqual({
        accessToken: expect.any(String),
        expiresIn: 900,
        user: {
          id: user.id,
          email: user.email,
          name: 'Test User',
          role: 'ADMIN',
          organization: { id: organization.id, name: 'Test Org' },
        },
      });
      for (const name of ['access_token', 'refresh_token']) {
        const line = setCookie(response, name);
        expect(line).toMatch(/HttpOnly/);
        expect(line).toMatch(/SameSite=Lax/);
        expect(line).toMatch(/Path=\//);
      }
      const stored = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      expect(stored.lastLoginAt).toBeInstanceOf(Date);
    });

    it('finds the account whatever the case of the email', async () => {
      const user = await createUser(prisma, organization.id);
      await signIn(user.email.toUpperCase()).expect(200);
    });

    it('answers a wrong password and an unknown email the same way', async () => {
      const user = await createUser(prisma, organization.id);

      const wrongPassword = await signIn(user.email, 'not the password').expect(
        401,
      );
      const unknownEmail = await signIn('nobody@test.example').expect(401);

      for (const response of [wrongPassword, unknownEmail]) {
        expect(response.headers['content-type']).toMatch(
          /application\/problem\+json/,
        );
        expect(response.body).toMatchObject({
          status: 401,
          detail: 'Email or password is incorrect.',
          code: 'invalid_credentials',
        });
        expect(setCookie(response, 'access_token')).toBeUndefined();
      }
    });

    it('refuses a deactivated account with the same answer', async () => {
      const user = await createUser(prisma, organization.id, {
        isActive: false,
      });
      const response = await signIn(user.email).expect(401);
      expect(response.body.code).toBe('invalid_credentials');
    });

    it('validates the body', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'not-an-email', password: '' })
        .expect(400);
      expect(response.body.errors).toEqual([
        { path: 'email', message: 'Enter a valid email address.' },
        { path: 'password', message: 'Enter your password.' },
      ]);
    });

    it('allows 5 attempts a minute per email, then answers 429', async () => {
      const user = await createUser(prisma, organization.id);
      const address = testClientAddress();
      for (let attempt = 0; attempt < 5; attempt++) {
        await signIn(user.email, 'wrong password', address).expect(401);
      }

      const limited = await signIn(user.email, TEST_PASSWORD, address).expect(
        429,
      );
      expect(limited.body).toMatchObject({
        status: 429,
        detail: 'Too many sign-in attempts. Try again in a minute.',
      });

      // Another account from the same client is not affected.
      const other = await createUser(prisma, organization.id);
      await signIn(other.email, TEST_PASSWORD, address).expect(200);
    });

    it('allows 20 attempts a minute per address, whatever the email, then answers 429', async () => {
      const from = (address: string, email: string) =>
        request(app.getHttpServer())
          .post('/auth/login')
          .set('X-Forwarded-For', address)
          .send({ email, password: 'not the password' });
      for (let attempt = 0; attempt < 20; attempt++) {
        await from('203.0.113.60', `nobody-${attempt}@example.test`).expect(
          401,
        );
      }

      const limited = await from(
        '203.0.113.60',
        'one-more@example.test',
      ).expect(429);
      expect(limited.body).toMatchObject({ status: 429 });

      // Another address is not affected.
      await from('203.0.113.61', 'one-more@example.test').expect(401);
    });
  });

  describe('GET /auth/me', () => {
    it('answers with the access token cookie', async () => {
      const { user, access } = await signedIn();
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', `access_token=${access}`)
        .expect(200);
      expect(response.body).toMatchObject({ id: user.id, role: 'EDITOR' });
    });

    it('answers with a Bearer token', async () => {
      const { user, body } = await signedIn();
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${body.accessToken}`)
        .expect(200);
      expect(response.body.id).toBe(user.id);
    });

    it('answers 401 problem+json without credentials or with a bad token', async () => {
      const none = await request(app.getHttpServer())
        .get('/auth/me')
        .expect(401);
      expect(none.body).toMatchObject({
        status: 401,
        code: 'missing_credentials',
      });

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', 'access_token=not.a.jwt')
        .expect(401);
    });

    it('refuses a deactivated user at once, even with a valid token', async () => {
      const { user, access } = await signedIn();
      await prisma.user.update({
        where: { id: user.id },
        data: { isActive: false },
      });

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', `access_token=${access}`)
        .expect(401);
    });
  });

  describe('POST /auth/refresh', () => {
    it('replaces both cookies', async () => {
      const { refresh } = await signedIn();

      const response = await refreshWith(refresh).expect(200);

      expect(response.body).toEqual({
        accessToken: expect.any(String),
        expiresIn: 900,
      });
      const next = cookieValue(response, 'refresh_token');
      expect(next).toBeTruthy();
      expect(next).not.toBe(refresh);
      expect(cookieValue(response, 'access_token')).toBeTruthy();
    });

    it('treats a refresh token used twice as stolen: the whole sign-in ends', async () => {
      const { refresh } = await signedIn();
      const rotated = cookieValue(
        await refreshWith(refresh).expect(200),
        'refresh_token',
      )!;

      const reused = await refreshWith(refresh).expect(401);
      // The cookies are cleared so the browser stops sending them.
      expect(cookieValue(reused, 'refresh_token')).toBe('');
      // The newer token was revoked with its family.
      await refreshWith(rotated).expect(401);
    });

    it('answers 401 without a refresh token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .expect(401);
      expect(response.body.code).toBe('missing_credentials');
    });

    it('is refused once the account is deactivated', async () => {
      const { user, refresh } = await signedIn();
      await prisma.user.update({
        where: { id: user.id },
        data: { isActive: false },
      });

      await refreshWith(refresh).expect(401);
    });
  });

  describe('POST /auth/logout', () => {
    it('ends the sign-in and clears the cookies', async () => {
      const { refresh } = await signedIn();

      const response = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', `refresh_token=${refresh}`)
        .expect(204);

      expect(cookieValue(response, 'access_token')).toBe('');
      expect(cookieValue(response, 'refresh_token')).toBe('');
      await refreshWith(refresh).expect(401);
    });

    it('answers 204 without cookies', async () => {
      await request(app.getHttpServer()).post('/auth/logout').expect(204);
    });
  });
});
