/** @vitest-environment happy-dom */
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithProviders } from '@/test/render';
import { SignInForm } from './SignInForm';

const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  search: new URLSearchParams(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: navigation.replace }),
  useSearchParams: () => navigation.search,
}));

const EMAIL = 'ada@example.test';
const PASSWORD = 'not-a-real-password';

function errorResponse(status: number, title: string, extra = {}) {
  return jsonResponse(status, {
    type: 'about:blank',
    title,
    status,
    ...extra,
  });
}

let fetch: ReturnType<typeof vi.fn>;

beforeEach(() => {
  navigation.replace.mockReset();
  navigation.search = new URLSearchParams();
  fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function signIn(email = EMAIL, password = PASSWORD) {
  const rendered = renderWithProviders(<SignInForm />);
  const { user } = rendered;
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  return rendered;
}

describe('SignInForm', () => {
  it('signs in with the trimmed email and opens the dashboard', async () => {
    fetch.mockResolvedValue(
      jsonResponse(200, {
        user: {
          id: 'u1',
          email: EMAIL,
          name: 'Ada',
          role: 'ADMIN',
          organizationId: 'o1',
        },
      }),
    );
    await signIn(`  ${EMAIL} `);

    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith('/dashboard'),
    );
    const request = fetch.mock.calls[0]?.[0] as Request;
    expect(new URL(request.url).pathname).toBe('/api/auth/login');
    expect(await request.json()).toEqual({ email: EMAIL, password: PASSWORD });
    // Not left in the page Next keeps hidden.
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('says the email or password is wrong, and marks only the password', async () => {
    fetch.mockResolvedValue(errorResponse(401, 'Invalid credentials'));
    await signIn();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email or password is incorrect.',
    );
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByLabelText('Email')).toHaveAttribute(
      'aria-invalid',
      'false',
    );
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it('holds the button after too many attempts', async () => {
    fetch.mockResolvedValue(errorResponse(429, 'Too many requests'));
    await signIn();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Too many sign-in attempts. Try again in a minute.',
    );
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
  });

  it('puts the API’s field errors under their fields', async () => {
    fetch.mockResolvedValue(
      errorResponse(400, 'Validation failed', {
        errors: [{ path: 'email', message: 'Enter a valid email address.' }],
      }),
    );
    await signIn('ada');

    const email = screen.getByLabelText('Email');
    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'));
    expect(email).toHaveAccessibleDescription(
      expect.stringContaining('Enter a valid email address.'),
    );
    // Announced at the field, with no form-level alert on top.
    expect(screen.getByRole('alert')).toHaveAttribute('id', 'email-error');
  });

  it('says the server didn’t answer when the request fails', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    await signIn();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t sign in: the server didn’t answer. Try again in a moment.',
    );
  });

  it('explains why the person is back on the sign-in page', () => {
    navigation.search = new URLSearchParams('reason=session-ended');
    renderWithProviders(<SignInForm />);
    expect(
      screen.getByText('Your session ended. Sign in again.'),
    ).toBeInTheDocument();
  });
});

describe('Signing in with a temporary password', () => {
  beforeEach(() => {
    fetch.mockResolvedValueOnce(
      errorResponse(401, 'Change required', {
        code: 'password_change_required',
      }),
    );
  });

  it('requires a different password and confirmation, then a fresh sign-in', async () => {
    fetch
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          user: {
            id: 'u1',
            email: EMAIL,
            name: 'Ada',
            role: 'EDITOR',
            organizationId: 'o1',
          },
        }),
      );
    const { user } = await signIn();
    const next = await screen.findByLabelText('New password');
    const confirm = screen.getByLabelText('Confirm new password');
    const submit = screen.getByRole('button', { name: 'Change password' });
    await user.click(submit);
    expect(screen.getByText('Use at least 12 characters.')).toBeInTheDocument();
    await user.type(next, PASSWORD);
    await user.click(submit);
    expect(
      screen.getByText(/different from your temporary/),
    ).toBeInTheDocument();
    const replacement = 'my-new-password';
    await user.clear(next);
    await user.type(next, replacement);
    await user.click(submit);
    expect(screen.getByText('Passwords don’t match.')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
    await user.type(confirm, replacement);
    await user.click(submit);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Password changed. Sign in with your new password.',
    );
    const request = fetch.mock.calls[1]?.[0] as Request;
    expect(new URL(request.url).pathname).toBe('/api/auth/first-password');
    expect(await request.json()).toEqual({
      email: EMAIL,
      password: PASSWORD,
      newPassword: replacement,
    });
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Email')).toHaveValue(EMAIL);
    const input = screen.getByLabelText('Password');
    expect(input).toHaveValue('');
    await user.type(input, replacement);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith('/dashboard'),
    );
  });

  it('stays signed out when the temporary password expires and clears it on return', async () => {
    fetch.mockResolvedValueOnce(errorResponse(401, 'Invalid credentials'));
    const { user } = await signIn();
    await user.type(
      await screen.findByLabelText('New password'),
      'a-new-test-password',
    );
    await user.type(
      screen.getByLabelText('Confirm new password'),
      'a-new-test-password',
    );
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /no longer valid/,
    );
    expect(fetch).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole('button', { name: 'Back to sign in' }));
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.queryByRole('status')).toBeNull();
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});
