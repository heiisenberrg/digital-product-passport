/** @vitest-environment happy-dom */
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ViewBeacon } from './ViewBeacon';

const api = vi.hoisted(() => ({
  POST: vi.fn(() => Promise.resolve({ data: undefined })),
}));

vi.mock('@/lib/api/client', () => ({ api }));

const passport = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** Opens a passport's page in a new tab: its own sessionStorage, shared cookies. */
function openInNewTab(publicId: string) {
  window.sessionStorage.clear();
  window.history.replaceState(null, '', `/passport/${publicId}`);
  render(<ViewBeacon publicId={publicId} />).unmount();
}

const counted = () =>
  api.POST.mock.calls.map(
    (call) =>
      (
        call as unknown as [string, { params: { path: { publicId: string } } }]
      )[1].params.path.publicId,
  );

beforeEach(() => {
  api.POST.mockClear();
});

afterEach(() => {
  // A new browser session: session cookies are gone.
  document.cookie = 'viewed_passports=; Max-Age=0; Path=/passport';
  vi.restoreAllMocks();
});

describe('ViewBeacon', () => {
  it('counts a passport once per browser session, however many tabs open it', () => {
    openInNewTab(passport(1));
    openInNewTab(passport(1));
    openInNewTab(passport(2));

    expect(counted()).toEqual([passport(1), passport(2)]);
  });

  it('remembers only the most recent passports, so the cookie stays small', () => {
    for (let n = 1; n <= 31; n += 1) openInNewTab(passport(n));
    api.POST.mockClear();

    openInNewTab(passport(31));
    openInNewTab(passport(1));

    expect(counted()).toEqual([passport(1)]);
    expect(document.cookie.length).toBeLessThan(1200);
  });

  it('counts every load when cookies are turned off', () => {
    vi.spyOn(document, 'cookie', 'get').mockReturnValue('');
    vi.spyOn(document, 'cookie', 'set').mockImplementation(() => undefined);

    openInNewTab(passport(1));
    openInNewTab(passport(1));

    expect(counted()).toEqual([passport(1), passport(1)]);
  });
});
