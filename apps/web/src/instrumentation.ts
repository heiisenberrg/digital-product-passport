/**
 * Runs once when the server starts, before it takes requests (Next.js calls
 * it in both runtimes; only Node.js serves requests here).
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { forwardPeerAddresses } = await import('./lib/http/forwarded-for');
    forwardPeerAddresses();
  }
}
