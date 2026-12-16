/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/error';
import { renderWithProviders } from '@/test/render';
import { useToast } from './Toaster';

const SENTENCE = 'Archived categories can’t be renamed.';

const conflict = new ApiError({
  type: 'about:blank',
  title: 'Conflict',
  status: 409,
  detail: SENTENCE,
  instance: '/categories/c1',
  requestId: 'req-42',
});

/** A button that shows an error toast for `cause`. */
function FailButton({ cause }: { cause: unknown }) {
  const toast = useToast();
  return (
    <button type="button" onClick={() => toast.error(cause)}>
      Fail
    </button>
  );
}

describe('error toast', () => {
  it('shows the API’s sentence alone in English, as before', async () => {
    const { user } = renderWithProviders(<FailButton cause={conflict} />);
    await user.click(screen.getByRole('button', { name: 'Fail' }));

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(SENTENCE);
    expect(alert).toHaveTextContent('Reference');
    expect(
      screen.getByRole('button', { name: 'Copy reference' }),
    ).toBeInTheDocument();
  });

  it('puts an Italian heading over the API’s English sentence', async () => {
    const { user } = renderWithProviders(<FailButton cause={conflict} />, {
      locale: 'it',
    });
    await user.click(screen.getByRole('button', { name: 'Fail' }));

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Impossibile completare l’operazione.');
    // Marked as English, so a screen reader says it in English.
    expect(screen.getByText(SENTENCE)).toHaveAttribute('lang', 'en');
    expect(alert).toHaveTextContent('Riferimento');
    expect(
      screen.getByRole('button', { name: 'Copia il riferimento' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chiudi' })).toBeInTheDocument();
  });
});
