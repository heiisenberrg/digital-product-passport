/** "https://dpp.example.com/passport/7c9e…" → "dpp.example.com/passport/7c9e…": how the design shows links. */
export function withoutScheme(url: string): string {
  return url.replace(/^https?:\/\//, '');
}
