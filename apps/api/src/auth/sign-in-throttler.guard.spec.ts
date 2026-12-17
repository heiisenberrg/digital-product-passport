import { ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';
import { TrackingThrottlerGuard } from '../tracking/tracking-throttler.guard.js';
import { SignInThrottlerGuard } from './sign-in-throttler.guard.js';

/** Two addresses of one IPv6 client: the same /64, written two ways. */
const FIRST = '2001:db8:0:1::1';
const NEXT = '2001:0DB8:0000:0001:00ab:00cd:00ef:0012';
/** Another client's network. */
const ELSEWHERE = '2001:db8:0:2::1';

// The trackers read only the request: the guards need none of their services here.
const services: ConstructorParameters<typeof ThrottlerGuard> = [
  { throttlers: [] },
  {} as never,
  {} as never,
];

/** Shows what each sign-in limit counts by. */
class SignInProbe extends SignInThrottlerGuard {
  constructor() {
    super(...services);
  }

  /** The 5-a-minute limit: address and email. */
  byAddressAndEmail(ip: string): Promise<string> {
    return this.getTracker({ ip, body: { email: 'elena@nordvik.example' } });
  }

  /** The 20-a-minute limit: address alone, whatever the email. */
  async byAddress(ip: string): Promise<string> {
    let tracker = '';
    // Catches what the guard hands ThrottlerGuard (a protected method).
    const base = ThrottlerGuard.prototype as unknown as {
      handleRequest(request: ThrottlerRequest): Promise<boolean>;
    };
    vi.spyOn(base, 'handleRequest').mockImplementationOnce(async (request) => {
      tracker = await request.getTracker({ ip }, request.context);
      return true;
    });
    await this.handleRequest({
      throttler: { name: 'sign-in-address' },
    } as unknown as ThrottlerRequest);
    return tracker;
  }
}

class TrackingProbe extends TrackingThrottlerGuard {
  constructor() {
    super(...services);
  }

  byAddress(ip: string): Promise<string> {
    return this.getTracker({ ip });
  }
}

describe('rate limits by address', () => {
  const signIn = new SignInProbe();
  const tracking = new TrackingProbe();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('count an IPv6 client by its /64, whichever address it takes', async () => {
    expect(await signIn.byAddressAndEmail(NEXT)).toBe(
      await signIn.byAddressAndEmail(FIRST),
    );
    expect(await signIn.byAddress(NEXT)).toBe(await signIn.byAddress(FIRST));
    expect(await tracking.byAddress(NEXT)).toBe(
      await tracking.byAddress(FIRST),
    );

    expect(await signIn.byAddress(FIRST)).toBe('2001:db8:0:1::/64');
    expect(await signIn.byAddress(ELSEWHERE)).not.toBe(
      await signIn.byAddress(FIRST),
    );
  });

  it('count an IPv4 address written as IPv6 as the IPv4 address', async () => {
    expect(await signIn.byAddress('::ffff:203.0.113.7')).toBe('203.0.113.7');
    expect(await signIn.byAddressAndEmail('::ffff:203.0.113.7')).toBe(
      '203.0.113.7|elena@nordvik.example',
    );
    expect(await tracking.byAddress('::ffff:203.0.113.7')).toBe('203.0.113.7');
  });
});
