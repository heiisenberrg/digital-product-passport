/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { SignInForm } from './SignInForm';
import { SignInHero } from './SignInHero';

const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => navigation,
  useSearchParams: () => new URLSearchParams('reason=session-ended'),
}));

let fetch: ReturnType<typeof vi.fn>;

beforeEach(() => {
  navigation.refresh.mockReset();
  fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function signInPage() {
  return renderWithProviders(
    <>
      <SignInHero />
      <SignInForm />
    </>,
    { locale: 'it' },
  );
}

describe('the sign-in page in Italian', () => {
  it('says everything in Italian, brand data aside', () => {
    signInPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Accedi' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Mostra la password' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('La sessione è scaduta. Accedi di nuovo.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent(
      'L’accesso dipende dal ruolo. Gli amministratori gestiscono utenti e impostazioni; gli editor creano e pubblicano i passaporti dei prodotti.',
    );
    expect(
      screen.getByRole('region', { name: 'Informazioni su DPP Studio' }),
    ).toHaveTextContent(
      'Ogni prodotto, un’unica fonte di verità da scansionare.',
    );
  });

  it('says how long to wait, from the API’s Retry-After', async () => {
    fetch.mockResolvedValue(
      new Response(
        JSON.stringify({ type: 'about:blank', title: 'Too many', status: 429 }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/problem+json',
            'Retry-After-sign-in': '42',
          },
        },
      ),
    );
    const { user } = signInPage();
    await user.type(screen.getByLabelText('Email'), 'ada@example.test');
    await user.type(screen.getByLabelText('Password'), 'not-a-real-password');
    await user.click(screen.getByRole('button', { name: 'Accedi' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Troppi tentativi di accesso. Riprova tra 42 secondi.',
    );
    expect(screen.getByRole('button', { name: 'Accedi' })).toBeDisabled();
  });

  it('marks the API’s field error as English', async () => {
    fetch.mockResolvedValue(
      new Response(
        JSON.stringify({
          type: 'about:blank',
          title: 'Validation failed',
          status: 400,
          errors: [{ path: 'email', message: 'Enter a valid email address.' }],
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      ),
    );
    const { user } = signInPage();
    await user.type(screen.getByLabelText('Email'), 'ada');
    await user.type(screen.getByLabelText('Password'), 'not-a-real-password');
    await user.click(screen.getByRole('button', { name: 'Accedi' }));

    expect(
      await screen.findByText('Enter a valid email address.'),
    ).toHaveAttribute('lang', 'en');
  });

  it('switches back to English from the corner of the form', async () => {
    const { user } = signInPage();

    await user.click(screen.getByRole('button', { name: 'EN, English' }));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Sign in' }),
    ).toBeInTheDocument();
    expect(navigation.refresh).toHaveBeenCalledOnce();
  });
});
