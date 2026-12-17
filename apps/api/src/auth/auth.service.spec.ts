import type { TokenPair } from '@nestjs/authentication';
import { AuthService } from './auth.service.js';

const TOKEN = 'a-refresh-token';
const OTHER_TOKEN = 'another-refresh-token';

const pair: TokenPair = {
  accessToken: 'access',
  refreshToken: 'next',
  expiresIn: 900,
} as TokenPair;

/** A promise the test settles. */
function gate() {
  let open!: () => void;
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { opened, open };
}

/** Lets every pending callback run, so a refresh that isn't waiting would start. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

/**
 * An AuthService whose TokenService.refresh logs each call and finishes when
 * `refresh` says; the store never finds a token to reopen.
 */
function authWith(refresh: (token: string) => Promise<TokenPair>) {
  const steps: string[] = [];
  const tokens = {
    refresh: async (token: string) => {
      steps.push(`starts ${token}`);
      const answer = await refresh(token);
      steps.push(`ends ${token}`);
      return answer;
    },
  };
  const store = { reopenReplacedToken: async () => false };
  const auth = new AuthService(
    {} as never,
    {} as never,
    tokens as never,
    store as never,
  );
  return { auth, steps };
}

describe('AuthService.refresh', () => {
  it('refreshes with one token once at a time: a copy sent meanwhile waits for the first', async () => {
    const first = gate();
    let calls = 0;
    const { auth, steps } = authWith(async () => {
      calls += 1;
      if (calls === 1) await first.opened;
      return pair;
    });

    const answers = [auth.refresh(TOKEN), auth.refresh(TOKEN)];
    await settle();
    expect(steps).toEqual([`starts ${TOKEN}`]);

    first.open();
    await Promise.all(answers);
    expect(steps).toEqual([
      `starts ${TOKEN}`,
      `ends ${TOKEN}`,
      `starts ${TOKEN}`,
      `ends ${TOKEN}`,
    ]);
  });

  it('refreshes with different tokens side by side', async () => {
    const first = gate();
    const { auth, steps } = authWith(async (token) => {
      if (token === TOKEN) await first.opened;
      return pair;
    });

    const answers = [auth.refresh(TOKEN), auth.refresh(OTHER_TOKEN)];
    await settle();
    expect(steps).toEqual([
      `starts ${TOKEN}`,
      `starts ${OTHER_TOKEN}`,
      `ends ${OTHER_TOKEN}`,
    ]);

    first.open();
    await Promise.all(answers);
  });

  it('goes on to the waiting copy when the first refresh fails', async () => {
    let calls = 0;
    const { auth } = authWith(async () => {
      calls += 1;
      if (calls === 1) throw new Error('Refresh token expired');
      return pair;
    });

    const [first, second] = [auth.refresh(TOKEN), auth.refresh(TOKEN)];

    await expect(first).rejects.toThrow('Refresh token expired');
    await expect(second).resolves.toBe(pair);
  });
});
