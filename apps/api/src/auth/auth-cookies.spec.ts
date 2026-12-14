import { readCookie } from './auth-cookies.js';

describe('readCookie', () => {
  it('finds a cookie among others', () => {
    expect(
      readCookie('theme=dark; refresh_token=abc; lang=it', 'refresh_token'),
    ).toBe('abc');
  });

  it('matches the whole name, not a prefix or suffix', () => {
    expect(
      readCookie('xrefresh_token=1; refresh_token_old=2', 'refresh_token'),
    ).toBeUndefined();
  });

  it('keeps "=" inside the value', () => {
    expect(readCookie('access_token=a.b=c=', 'access_token')).toBe('a.b=c=');
  });

  it('decodes percent-encoding and strips quotes', () => {
    expect(readCookie('a=%7Bx%7D; b="quoted"', 'a')).toBe('{x}');
    expect(readCookie('a=%7Bx%7D; b="quoted"', 'b')).toBe('quoted');
  });

  it('returns a malformed encoding as it is', () => {
    expect(readCookie('a=%E0%A4%A', 'a')).toBe('%E0%A4%A');
  });

  it('answers undefined without a header or without the cookie', () => {
    expect(readCookie(undefined, 'a')).toBeUndefined();
    expect(readCookie('', 'a')).toBeUndefined();
    expect(readCookie('b=1', 'a')).toBeUndefined();
  });
});
