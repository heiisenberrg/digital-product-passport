/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { Pagination } from './Pagination';

const META = { page: 2, pageSize: 25, total: 1234, totalPages: 50 };

describe('Pagination', () => {
  it('says where the list is, in English by default', () => {
    renderWithProviders(
      <Pagination meta={META} onPage={vi.fn()} onPageSize={vi.fn()} />,
    );
    expect(screen.getByText('26–50 of 1,234')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  });

  it('speaks Italian, with Italian numbers', async () => {
    const onPage = vi.fn();
    const { user } = renderWithProviders(
      <Pagination meta={META} onPage={onPage} onPageSize={vi.fn()} />,
      { locale: 'it' },
    );
    expect(
      screen.getByRole('navigation', { name: 'Paginazione' }),
    ).toBeInTheDocument();
    expect(screen.getByText('26–50 di 1.234')).toBeInTheDocument();
    expect(screen.getByText('Righe per pagina')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Precedente' }));
    await user.click(screen.getByRole('button', { name: 'Successiva' }));
    expect(onPage.mock.calls).toEqual([[1], [3]]);
  });
});
