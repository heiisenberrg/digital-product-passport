/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { renderWithProviders } from '@/test/render';
import { AdminOnly } from './AdminOnly';

const session = vi.hoisted(() => ({
  current: { data: undefined as unknown, error: null as Error | null },
}));

vi.mock('../session', () => ({ useCurrentUser: () => session.current }));

const refused = (status: number) =>
  new ApiError({
    type: 'about:blank',
    title: 'Refused',
    status,
    instance: '/auth/me',
    requestId: 'req-1',
  });

afterEach(() => {
  session.current = { data: undefined, error: null };
});

describe('AdminOnly', () => {
  it('keeps the placeholder on a 401: the client is already opening /login', () => {
    session.current = { data: undefined, error: refused(401) };

    renderWithProviders(
      <AdminOnly>
        <p>Users</p>
      </AdminOnly>,
    );

    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(screen.queryByText('Users')).not.toBeInTheDocument();
  });

  it('passes any other error on to the error page', () => {
    session.current = { data: undefined, error: refused(500) };
    // React reports the error it rethrows; the test expects it.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() =>
      renderWithProviders(
        <AdminOnly>
          <p>Users</p>
        </AdminOnly>,
      ),
    ).toThrow('Refused');
  });
});
