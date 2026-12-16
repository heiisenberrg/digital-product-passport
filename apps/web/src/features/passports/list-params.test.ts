import { describe, expect, it } from 'vitest';
import {
  passportQuery,
  readPassportList,
  writePassportList,
} from './list-params';

describe('passport list params', () => {
  it('reads the search, status tab and page from the address bar', () => {
    const params = new URLSearchParams(
      'q=+jacket+&status=WITHDRAWN&page=2&rows=50',
    );
    expect(readPassportList(params)).toEqual({
      q: 'jacket',
      status: 'WITHDRAWN',
      page: 2,
      pageSize: 50,
    });
  });

  it('drops what the API would refuse', () => {
    const params = new URLSearchParams('status=withdrawn&page=0&rows=30');
    expect(readPassportList(params)).toEqual({
      q: '',
      status: undefined,
      page: 1,
      pageSize: 25,
    });
  });

  it('writes only what differs from the defaults, and reads it back', () => {
    const state = {
      q: '3f2a9c1e',
      status: 'ACTIVE' as const,
      page: 1,
      pageSize: 25,
    };
    const query = writePassportList(state);
    expect(query.toString()).toBe('q=3f2a9c1e&status=ACTIVE');
    expect(readPassportList(query)).toEqual(state);
  });

  it('leaves a blank search out of the API query', () => {
    expect(passportQuery({ q: '', page: 3, pageSize: 100 })).toEqual({
      q: undefined,
      status: undefined,
      page: 3,
      pageSize: 100,
    });
  });
});
