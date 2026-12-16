import { randomUUID } from 'node:crypto';
import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request, { type Response } from 'supertest';
import type { UserRole } from '../../src/generated/prisma/client.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';

/** Same cost as the app uses under NODE_ENV=test (see AuthModule). */
const hasher = new PasswordHasher({ logN: 10 });

/** Every test user's password. */
export const TEST_PASSWORD = 'correct horse battery staple';

/** A fresh organization, so each test file works on its own data. */
export function createOrganization(prisma: PrismaService) {
  return prisma.organization.create({
    data: { name: 'Test Org', slug: `test-${randomUUID()}` },
  });
}

/** A user with a unique email and TEST_PASSWORD. */
export async function createUser(
  prisma: PrismaService,
  organizationId: string,
  options: { role?: UserRole; isActive?: boolean; name?: string } = {},
) {
  return prisma.user.create({
    data: {
      organizationId,
      name: options.name ?? 'Test User',
      email: `user-${randomUUID()}@test.example`,
      role: options.role ?? 'EDITOR',
      isActive: options.isActive ?? true,
      passwordHash: await hasher.hash(TEST_PASSWORD),
    },
  });
}

let lastClientAddress = Math.floor(Math.random() * 30_000);

/**
 * A client address of its own, from 198.18.0.0/15 (set aside for tests). A
 * suite signs in many times a minute; one address would meet the sign-in limit
 * per address (20 a minute), which is meant for one client trying many emails.
 */
export function testClientAddress(): string {
  lastClientAddress += 1;
  const n = lastClientAddress % 65_536;
  return `198.18.${Math.floor(n / 256)}.${n % 256}`;
}

/**
 * Signs in a new user of `organizationId` through POST /auth/login and returns
 * the header that authenticates their requests.
 */
export async function bearerFor(
  app: NestExpressApplication,
  prisma: PrismaService,
  organizationId: string,
  role: UserRole,
): Promise<{ Authorization: string }> {
  const user = await createUser(prisma, organizationId, { role });
  const response = await request(app.getHttpServer())
    .post('/auth/login')
    .set('X-Forwarded-For', testClientAddress())
    .send({ email: user.email, password: TEST_PASSWORD })
    .expect(200);
  const { accessToken } = response.body as { accessToken: string };
  return { Authorization: `Bearer ${accessToken}` };
}

/** The `Set-Cookie` lines of a response, one per cookie. */
export function setCookies(response: Response): string[] {
  const header = response.headers['set-cookie'] as unknown;
  if (Array.isArray(header)) return header as string[];
  return typeof header === 'string' ? [header] : [];
}

/** The `Set-Cookie` line that sets `name`, or undefined. */
export function setCookie(
  response: Response,
  name: string,
): string | undefined {
  return setCookies(response).find((line) => line.startsWith(`${name}=`));
}

/** The value a response set for cookie `name` ('' when it was cleared). */
export function cookieValue(
  response: Response,
  name: string,
): string | undefined {
  const line = setCookie(response, name);
  return line?.slice(name.length + 1).split(';')[0];
}
