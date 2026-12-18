/** @vitest-environment happy-dom */
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Params } from './list-params';
import { useUrlState } from './useUrlState';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/products',
  useSearchParams: () => new URLSearchParams('q=jacket'),
}));

interface ListState {
  q: string;
  page: number;
}

function read(params: Params): ListState {
  return { q: params.get('q') ?? '', page: Number(params.get('page') ?? 1) };
}

function write(state: ListState): URLSearchParams {
  const query = new URLSearchParams();
  if (state.q) query.set('q', state.q);
  if (state.page > 1) query.set('page', String(state.page));
  return query;
}

describe('useUrlState', () => {
  beforeEach(() => {
    router.push.mockClear();
    router.replace.mockClear();
  });

  it('reads the state from the address', () => {
    const { result } = renderHook(() => useUrlState(read, write));

    expect(result.current[0]).toEqual({ q: 'jacket', page: 1 });
  });

  it('adds a history entry for a page, filter or order, so Back undoes it', () => {
    const { result } = renderHook(() => useUrlState(read, write));

    act(() => result.current[1]({ q: 'jacket', page: 2 }));

    expect(router.push).toHaveBeenCalledWith('/products?q=jacket&page=2', {
      scroll: false,
    });
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('replaces the entry while typing, so a search isn’t one entry per word', () => {
    const { result } = renderHook(() => useUrlState(read, write));

    act(() => result.current[1]({ q: 'jack', page: 1 }, 'replace'));

    expect(router.replace).toHaveBeenCalledWith('/products?q=jack', {
      scroll: false,
    });
    expect(router.push).not.toHaveBeenCalled();
  });

  it('leaves out the query when nothing is set', () => {
    const { result } = renderHook(() => useUrlState(read, write));

    act(() => result.current[1]({ q: '', page: 1 }));

    expect(router.push).toHaveBeenCalledWith('/products', { scroll: false });
  });
});
