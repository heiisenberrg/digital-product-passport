import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import {
  bearerFor,
  cookieValue,
  createOrganization,
  createUser,
  TEST_PASSWORD,
  testClientAddress,
} from './support/fixtures.js';

type Headers = { Authorization: string };
type ErrorBody = {
  detail: string;
  errors?: { path: string; message: string }[];
};
type User = {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'EDITOR';
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

const NEW_PASSWORD = 'a different long password';

describe('Users (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const login = (email: string, password = TEST_PASSWORD) =>
    http()
      .post('/auth/login')
      .set('X-Forwarded-For', testClientAddress())
      .send({ email, password });
  const firstPassword = (
    email: string,
    password: string,
    newPassword: string,
  ) =>
    http()
      .post('/auth/first-password')
      .set('X-Forwarded-For', testClientAddress())
      .send({ email, password, newPassword });
  const refreshWith = (refreshToken: string) =>
    http().post('/auth/refresh').set('Cookie', `refresh_token=${refreshToken}`);

  /** A new user of the organization, signed in: their id, header and refresh token. */
  async function signedIn(
    organizationId: string,
    role: 'ADMIN' | 'EDITOR' = 'EDITOR',
    name?: string,
  ) {
    const user = await createUser(prisma, organizationId, { role, name });
    const response = await login(user.email).expect(200);
    const { accessToken } = response.body as { accessToken: string };
    return {
      user,
      headers: { Authorization: `Bearer ${accessToken}` } as Headers,
      refresh: cookieValue(response, 'refresh_token')!,
    };
  }

  const patch = (headers: Headers, id: string, body: object) =>
    http().patch(`/users/${id}`).set(headers).send(body);

  const fieldErrors = (body: unknown) =>
    Object.fromEntries(
      ((body as ErrorBody).errors ?? []).map((e) => [e.path, e.message]),
    );

  describe('GET /users', () => {
    it('lists the organization’s users: active ones first, each by name', async () => {
      const org = await createOrganization(prisma);
      const admin = await signedIn(org.id, 'ADMIN', 'Mia Admin');
      await createUser(prisma, org.id, { name: 'Zoe Active' });
      await createUser(prisma, org.id, { name: 'Abe Gone', isActive: false });
      await createUser(prisma, org.id, { name: 'Bea Active' });
      const other = await createOrganization(prisma);
      await createUser(prisma, other.id, { name: 'Elsewhere' });

      const response = await http()
        .get('/users')
        .set(admin.headers)
        .expect(200);
      const users = (response.body as { data: User[] }).data;

      expect(users.map((u) => u.name)).toEqual([
        'Bea Active',
        'Mia Admin',
        'Zoe Active',
        'Abe Gone',
      ]);
      const me = users.find((u) => u.id === admin.user.id)!;
      expect(me).toEqual({
        id: admin.user.id,
        name: 'Mia Admin',
        email: admin.user.email,
        role: 'ADMIN',
        isActive: true,
        lastLoginAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT.+Z$/),
        createdAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT.+Z$/),
      });
      expect(users.find((u) => u.name === 'Zoe Active')?.lastLoginAt).toBe(
        null,
      );
      expect(JSON.stringify(response.body)).not.toContain('password');
    });

    it('finds people by every word of their name or email address', async () => {
      const org = await createOrganization(prisma);
      const admin = await signedIn(org.id, 'ADMIN', 'Mia Admin');
      const zoe = await createUser(prisma, org.id, { name: 'Zoe Active' });
      await createUser(prisma, org.id, { name: 'Abe Gone', isActive: false });
      const other = await createOrganization(prisma);
      await createUser(prisma, other.id, { name: 'Zoe Elsewhere' });
      const names = async (q: string) =>
        (
          (
            await http()
              .get('/users')
              .query({ q })
              .set(admin.headers)
              .expect(200)
          ).body as { data: User[] }
        ).data.map((u) => u.name);

      expect(await names('zoe')).toEqual(['Zoe Active']);
      expect(await names('ABE')).toEqual(['Abe Gone']);
      expect(await names(zoe.email.slice(5, 17))).toEqual(['Zoe Active']);
      expect(await names('zoe gone')).toEqual([]);
      expect(await names('  ')).toHaveLength(3);
      await http()
        .get('/users')
        .query({ q: 'a'.repeat(101) })
        .set(admin.headers)
        .expect(400);
    });

    it('matches a search with no letters or digits as typed, not as no search', async () => {
      const org = await createOrganization(prisma);
      const admin = await signedIn(org.id, 'ADMIN', 'Mia Admin');
      await createUser(prisma, org.id, { name: 'Berg & Holm' });
      const names = async (q: string) =>
        (
          (
            await http()
              .get('/users')
              .query({ q })
              .set(admin.headers)
              .expect(200)
          ).body as { data: User[] }
        ).data.map((u) => u.name);

      expect(await names('&')).toEqual(['Berg & Holm']);
      expect(await names('%')).toEqual([]);
      expect(await names('@')).toHaveLength(2);
    });

    it('is for administrators only', async () => {
      const org = await createOrganization(prisma);
      const editor = await bearerFor(app, prisma, org.id, 'EDITOR');
      await http().get('/users').set(editor).expect(403);
      await http().get('/users').expect(401);
    });
  });

  describe('POST /users', () => {
    it('requires a new password before issuing any session to a created user', async () => {
      const org = await createOrganization(prisma);
      const admin = await bearerFor(app, prisma, org.id, 'ADMIN');
      const email = `New.Person-${randomUUID()}@Test.Example`;

      const response = await http()
        .post('/users')
        .set(admin)
        .send({
          name: '  Jonas Holm ',
          email,
          role: 'EDITOR',
          password: NEW_PASSWORD,
        })
        .expect(201);

      const created = response.body as User;
      expect(created).toMatchObject({
        name: 'Jonas Holm',
        email: email.toLowerCase(),
        role: 'EDITOR',
        isActive: true,
        lastLoginAt: null,
      });
      expect(created).not.toHaveProperty('passwordHash');
      await login(email, 'incorrect')
        .expect(401)
        .expect(({ body }) => {
          expect(body).toMatchObject({ code: 'invalid_credentials' });
        });
      const challenge = await login(email, NEW_PASSWORD).expect(401);
      expect(challenge.body).toMatchObject({
        code: 'password_change_required',
      });
      expect(challenge.body).not.toHaveProperty('accessToken');
      expect(challenge.headers['set-cookie']).toBeUndefined();
      expect(
        await prisma.refreshTokenFamily.count({
          where: { userId: created.id },
        }),
      ).toBe(0);
      await firstPassword(email, 'incorrect', TEST_PASSWORD).expect(401);
      await firstPassword(email, NEW_PASSWORD, 'too short').expect(400);
      await firstPassword(email, NEW_PASSWORD, NEW_PASSWORD).expect(422);
      const results = await Promise.all([
        firstPassword(email, NEW_PASSWORD, TEST_PASSWORD),
        firstPassword(email, NEW_PASSWORD, TEST_PASSWORD),
      ]);
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        204, 401,
      ]);
      for (const r of results) expect(r.headers['set-cookie']).toBeUndefined();
      expect(
        await prisma.user.findUniqueOrThrow({ where: { id: created.id } }),
      ).toMatchObject({
        lastLoginAt: null,
        mustChangePassword: false,
        passwordVersion: 1,
      });
      expect(
        await prisma.auditLog.count({
          where: { entityId: created.id, action: 'PASSWORD_CHANGED' },
        }),
      ).toBe(1);
      await firstPassword(email, TEST_PASSWORD, NEW_PASSWORD).expect(401);
      await login(email, NEW_PASSWORD).expect(401);
      const signIn = await login(email.toLowerCase(), TEST_PASSWORD).expect(
        200,
      );
      expect((signIn.body as { user: { id: string } }).user.id).toBe(
        created.id,
      );
    });

    it('blocks existing access and refresh tokens while a first password is required', async () => {
      const org = await createOrganization(prisma);
      const { user, headers, refresh } = await signedIn(org.id);
      await prisma.user.update({
        where: { id: user.id },
        data: { mustChangePassword: true },
      });
      await http().get('/auth/me').set(headers).expect(401);
      await refreshWith(refresh).expect(401);
      await prisma.user.update({
        where: { id: user.id },
        data: { isActive: false },
      });
      await firstPassword(user.email, TEST_PASSWORD, NEW_PASSWORD).expect(401);
      await login(user.email)
        .expect(401)
        .expect(({ body }) => {
          expect(body).toMatchObject({ code: 'invalid_credentials' });
        });
    });

    it('answers 409 when the email address already has an account', async () => {
      const org = await createOrganization(prisma);
      const admin = await bearerFor(app, prisma, org.id, 'ADMIN');
      const existing = await createUser(prisma, org.id);

      const response = await http()
        .post('/users')
        .set(admin)
        .send({
          name: 'Twin',
          email: existing.email.toUpperCase(),
          role: 'EDITOR',
          password: NEW_PASSWORD,
        })
        .expect(409);

      expect(response.body).toMatchObject({ type: 'urn:dpp:error:duplicate' });
      expect(fieldErrors(response.body)).toEqual({
        email: 'A user with this email address already exists.',
      });
    });

    it('names every field that needs fixing', async () => {
      const org = await createOrganization(prisma);
      const admin = await bearerFor(app, prisma, org.id, 'ADMIN');

      const response = await http()
        .post('/users')
        .set(admin)
        .send({
          name: ' ',
          email: 'not-an-email',
          role: 'OWNER',
          password: 'short',
        })
        .expect(400);

      expect(fieldErrors(response.body)).toEqual({
        name: 'Enter their name.',
        email: 'Enter a valid email address.',
        role: 'Choose Administrator or Editor.',
        password: 'Use at least 12 characters.',
      });
    });

    it('is for administrators only', async () => {
      const org = await createOrganization(prisma);
      const editor = await bearerFor(app, prisma, org.id, 'EDITOR');
      await http()
        .post('/users')
        .set(editor)
        .send({
          name: 'Sneaky',
          email: `sneaky-${randomUUID()}@test.example`,
          role: 'ADMIN',
          password: NEW_PASSWORD,
        })
        .expect(403);
    });
  });

  describe('PATCH /users/:id', () => {
    it('changes a role', async () => {
      const org = await createOrganization(prisma);
      const admin = await bearerFor(app, prisma, org.id, 'ADMIN');
      const editor = await createUser(prisma, org.id);

      const response = await patch(admin, editor.id, { role: 'ADMIN' }).expect(
        200,
      );
      expect((response.body as User).role).toBe('ADMIN');
    });

    it('deactivating someone signs them out at once; reactivating lets them back in', async () => {
      const org = await createOrganization(prisma);
      const admin = await bearerFor(app, prisma, org.id, 'ADMIN');
      const editor = await signedIn(org.id);

      const response = await patch(admin, editor.user.id, {
        isActive: false,
      }).expect(200);
      expect((response.body as User).isActive).toBe(false);

      await http().get('/auth/me').set(editor.headers).expect(401);
      await refreshWith(editor.refresh).expect(401);
      await login(editor.user.email).expect(401);

      await patch(admin, editor.user.id, { isActive: true }).expect(200);
      await login(editor.user.email).expect(200);
    });

    it('setting a new password ends their sessions; the old password stops working', async () => {
      const org = await createOrganization(prisma);
      const admin = await bearerFor(app, prisma, org.id, 'ADMIN');
      const editor = await signedIn(org.id);

      await patch(admin, editor.user.id, { password: NEW_PASSWORD }).expect(
        200,
      );

      await refreshWith(editor.refresh).expect(401);
      await login(editor.user.email).expect(401);
      await login(editor.user.email, NEW_PASSWORD).expect(200);
    });

    it('setting a new password refuses their access tokens at once, not when they expire', async () => {
      const org = await createOrganization(prisma);
      const admin = await bearerFor(app, prisma, org.id, 'ADMIN');
      const editor = await signedIn(org.id);
      const browser = await login(editor.user.email).expect(200);
      const cookie = `access_token=${cookieValue(browser, 'access_token')!}`;
      await http().get('/auth/me').set(editor.headers).expect(200);
      await http().get('/auth/me').set('Cookie', cookie).expect(200);

      await patch(admin, editor.user.id, { password: NEW_PASSWORD }).expect(
        200,
      );

      await http().get('/auth/me').set(editor.headers).expect(401);
      await http().get('/auth/me').set('Cookie', cookie).expect(401);
    });

    it('keeps the last active administrator an active administrator', async () => {
      const org = await createOrganization(prisma);
      const admin = await signedIn(org.id, 'ADMIN');

      const demote = await patch(admin.headers, admin.user.id, {
        role: 'EDITOR',
      }).expect(422);
      expect(fieldErrors(demote.body)).toEqual({
        role: 'You can’t change the role of the last active administrator.',
      });

      // A deactivated administrator doesn't count.
      await createUser(prisma, org.id, { role: 'ADMIN', isActive: false });
      await patch(admin.headers, admin.user.id, { role: 'EDITOR' }).expect(422);

      const after = await prisma.user.findUniqueOrThrow({
        where: { id: admin.user.id },
      });
      expect(after.role).toBe('ADMIN');
    });

    it('lets one of two administrators be demoted, then not the other', async () => {
      const org = await createOrganization(prisma);
      const first = await signedIn(org.id, 'ADMIN');
      const second = await createUser(prisma, org.id, { role: 'ADMIN' });

      await patch(first.headers, second.id, { role: 'EDITOR' }).expect(200);
      await patch(first.headers, first.user.id, { role: 'EDITOR' }).expect(422);
    });

    it('two administrators demoting each other at once leaves one', async () => {
      const org = await createOrganization(prisma);
      const first = await signedIn(org.id, 'ADMIN');
      const second = await signedIn(org.id, 'ADMIN');

      const responses = await Promise.all([
        patch(first.headers, second.user.id, { role: 'EDITOR' }),
        patch(second.headers, first.user.id, { role: 'EDITOR' }),
      ]);

      // The loser is refused either way: 422 when it waited on the lock, 403
      // when the winner had already made its caller an editor.
      const [winner, loser] = responses
        .map((r) => r.status)
        .sort((a, b) => a - b);
      expect(winner).toBe(200);
      expect([403, 422]).toContain(loser);
      const admins = await prisma.user.count({
        where: { organizationId: org.id, role: 'ADMIN', isActive: true },
      });
      expect(admins).toBe(1);
    });

    it('refuses deactivating yourself and setting your own password here', async () => {
      const org = await createOrganization(prisma);
      const admin = await signedIn(org.id, 'ADMIN');
      await createUser(prisma, org.id, { role: 'ADMIN' });

      const deactivate = await patch(admin.headers, admin.user.id, {
        isActive: false,
      }).expect(422);
      expect(fieldErrors(deactivate.body)).toEqual({
        isActive: 'You can’t deactivate your own account.',
      });

      const password = await patch(admin.headers, admin.user.id, {
        password: NEW_PASSWORD,
      }).expect(422);
      expect(fieldErrors(password.body)).toEqual({
        password: 'Change your own password in Settings.',
      });
    });

    it('answers 404 for a user of another organization, 400 for a bad id', async () => {
      const org = await createOrganization(prisma);
      const admin = await bearerFor(app, prisma, org.id, 'ADMIN');
      const other = await createOrganization(prisma);
      const stranger = await createUser(prisma, other.id);

      await patch(admin, stranger.id, { isActive: false }).expect(404);
      const bad = await patch(admin, 'not-a-uuid', { isActive: false }).expect(
        400,
      );
      expect((bad.body as ErrorBody).errors?.[0]?.message).toBe(
        'Not a user id.',
      );
      const unchanged = await prisma.user.findUniqueOrThrow({
        where: { id: stranger.id },
      });
      expect(unchanged.isActive).toBe(true);
    });

    it('changes nothing for an empty body', async () => {
      const org = await createOrganization(prisma);
      const admin = await bearerFor(app, prisma, org.id, 'ADMIN');
      const editor = await createUser(prisma, org.id);

      const response = await patch(admin, editor.id, {}).expect(200);
      expect(response.body).toMatchObject({
        id: editor.id,
        role: 'EDITOR',
        isActive: true,
      });
    });

    it('is for administrators only', async () => {
      const org = await createOrganization(prisma);
      const editor = await bearerFor(app, prisma, org.id, 'EDITOR');
      const colleague = await createUser(prisma, org.id);
      await patch(editor, colleague.id, { role: 'ADMIN' }).expect(403);
    });
  });

  describe('PATCH /users/me/password', () => {
    const change = (headers: Headers, body: object) =>
      http().patch('/users/me/password').set(headers).send(body);

    it('changes your password, ends your other sessions and signs this one in again', async () => {
      const org = await createOrganization(prisma);
      const me = await signedIn(org.id);
      const elsewhere = await login(me.user.email).expect(200);

      const response = await change(me.headers, {
        currentPassword: TEST_PASSWORD,
        newPassword: NEW_PASSWORD,
      }).expect(200);

      expect(response.body).toEqual({
        accessToken: expect.any(String),
        expiresIn: expect.any(Number),
      });
      const refresh = cookieValue(response, 'refresh_token');
      expect(refresh).toBeTruthy();
      expect(cookieValue(response, 'access_token')).toBeTruthy();

      await refreshWith(me.refresh).expect(401);
      await refreshWith(cookieValue(elsewhere, 'refresh_token')!).expect(401);
      await refreshWith(refresh!).expect(200);
      await login(me.user.email).expect(401);
      await login(me.user.email, NEW_PASSWORD).expect(200);
    });

    it('answers 422 when the current password is wrong, and changes nothing', async () => {
      const org = await createOrganization(prisma);
      const me = await signedIn(org.id);

      const response = await change(me.headers, {
        currentPassword: 'not my password',
        newPassword: NEW_PASSWORD,
      }).expect(422);

      expect(fieldErrors(response.body)).toEqual({
        currentPassword: 'Current password is incorrect.',
      });
      await refreshWith(me.refresh).expect(200);
      await login(me.user.email).expect(200);
    });

    it('refuses your other devices’ access tokens at once; this device carries on', async () => {
      const org = await createOrganization(prisma);
      const me = await signedIn(org.id);
      const elsewhere = await login(me.user.email).expect(200);
      const otherDevice = {
        Authorization: `Bearer ${(elsewhere.body as { accessToken: string }).accessToken}`,
      };

      const response = await change(me.headers, {
        currentPassword: TEST_PASSWORD,
        newPassword: NEW_PASSWORD,
      }).expect(200);

      const { accessToken } = response.body as { accessToken: string };
      await http().get('/auth/me').set(otherDevice).expect(401);
      await http().get('/auth/me').set(me.headers).expect(401);
      await http()
        .get('/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
      // The new sign-in's refresh keeps the new version too.
      const refreshed = await refreshWith(
        cookieValue(response, 'refresh_token')!,
      ).expect(200);
      await http()
        .get('/auth/me')
        .set(
          'Authorization',
          `Bearer ${(refreshed.body as { accessToken: string }).accessToken}`,
        )
        .expect(200);
    });

    it('allows 5 tries a minute per person, so a stolen session can’t guess the password', async () => {
      const org = await createOrganization(prisma);
      const me = await signedIn(org.id);
      const wrong = {
        currentPassword: 'not my password',
        newPassword: NEW_PASSWORD,
      };

      for (let attempt = 1; attempt <= 5; attempt++) {
        await change(me.headers, wrong).expect(422);
      }
      const refused = await change(me.headers, wrong).expect(429);

      expect((refused.body as ErrorBody).detail).toBe(
        'Too many password attempts. Try again in a minute.',
      );
      // Another person isn't held back.
      const other = await signedIn(org.id);
      await change(other.headers, wrong).expect(422);
    });

    it('names the fields that need fixing', async () => {
      const org = await createOrganization(prisma);
      const me = await signedIn(org.id);

      const response = await change(me.headers, {
        currentPassword: '',
        newPassword: 'short',
      }).expect(400);

      expect(fieldErrors(response.body)).toEqual({
        currentPassword: 'Enter your current password.',
        newPassword: 'Use at least 12 characters.',
      });
    });

    it('needs a signed-in user', async () => {
      await http()
        .patch('/users/me/password')
        .send({ currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD })
        .expect(401);
    });
  });
});
