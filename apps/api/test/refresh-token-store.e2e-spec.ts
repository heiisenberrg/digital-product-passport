import type {
  RefreshTokenRecord,
  RefreshTokenStore,
} from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaRefreshTokenStore } from '../src/auth/prisma-refresh-token.store.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { createOrganization, createUser } from './support/fixtures.js';

/**
 * The contract suite invents user ids ("user-<uuid>"), but refresh_token_families.user_id
 * is a real foreign key to users. This wrapper gives each invented id a real user
 * and translates both ways; every call still reaches the real store unchanged.
 */
class WithRealUsers implements RefreshTokenStore {
  private readonly toReal = new Map<string, Promise<string>>();
  private readonly toInvented = new Map<string, string>();

  constructor(
    private readonly store: PrismaRefreshTokenStore,
    private readonly prisma: PrismaService,
    private readonly organizationId: string,
  ) {}

  private real(invented: string): Promise<string> {
    let id = this.toReal.get(invented);
    if (!id) {
      id = createUser(this.prisma, this.organizationId).then((user) => {
        this.toInvented.set(user.id, invented);
        return user.id;
      });
      this.toReal.set(invented, id);
    }
    return id;
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const record = await this.store.getRefreshToken(id);
    return (
      record && {
        ...record,
        userId: this.toInvented.get(record.userId) ?? record.userId,
      }
    );
  }
  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.store.saveRefreshToken({
      ...record,
      userId: await this.real(record.userId),
    });
  }
  markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    return this.store.markRefreshTokenUsed(id, at);
  }
  revokeRefreshTokenFamily(familyId: string): Promise<void> {
    return this.store.revokeRefreshTokenFamily(familyId);
  }
  isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    return this.store.isRefreshTokenFamilyRevoked(familyId);
  }
  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.store.revokeUserRefreshTokens(await this.real(userId));
  }
}

describe('PrismaRefreshTokenStore meets the RefreshTokenStore contract (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let store: PrismaRefreshTokenStore;
  let organizationId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    store = app.get(PrismaRefreshTokenStore);
    organizationId = (await createOrganization(prisma)).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const cases = authenticationStoreContract(
    () => ({ refreshTokens: new WithRealUsers(store, prisma, organizationId) }),
    // `concurrent` adds the races: 8 parallel uses of one token, exactly one may win.
    { contracts: ['refreshTokens'], concurrent: true },
  );

  for (const contractCase of cases) {
    it(contractCase.name, () => contractCase.run());
  }
});
