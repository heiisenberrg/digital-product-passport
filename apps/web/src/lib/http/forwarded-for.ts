import { subscribe } from 'node:diagnostics_channel';
import type { IncomingMessage } from 'node:http';
import { isIP, type Socket } from 'node:net';

/**
 * X-Forwarded-For with `peer`, the address that connected to this server,
 * added at the end, as a proxy adds it (nginx's $proxy_add_x_forwarded_for).
 * What the client wrote stays in front: the API believes only as many
 * entries from the end as TRUST_PROXY allows, so it finds the peer and
 * ignores the rest. An IPv4 peer on an IPv6 socket ("::ffff:203.0.113.7")
 * is written as plain IPv4.
 */
export function appendPeer(
  forwardedFor: string | string[] | undefined,
  peer: string | undefined,
): string | undefined {
  const sent = Array.isArray(forwardedFor)
    ? forwardedFor.join(', ')
    : forwardedFor;
  if (!peer) return sent;
  const mapped = peer.toLowerCase().startsWith('::ffff:')
    ? peer.slice(7)
    : null;
  const address = mapped && isIP(mapped) === 4 ? mapped : peer;
  return sent?.trim() ? `${sent}, ${address}` : address;
}

/** Subscribed once per server process. */
let forwarding = false;

/**
 * From now on, every request this server takes gets its peer added to
 * X-Forwarded-For (see appendPeer), before Next.js reads it. Without this,
 * Next.js sends the /api and /q requests on to the API with the client's own
 * header untouched, so a client could pick the address the API sees: dodge the
 * sign-in limit, fake the audit log's and the scans' addresses.
 *
 * Node announces every request on this channel just before the server's
 * request handler (Next.js) gets it. WebSocket upgrades are not announced,
 * and keep the client's header: the API has none.
 */
export function forwardPeerAddresses(): void {
  if (forwarding) return;
  forwarding = true;
  subscribe('http.server.request.start', (message) => {
    const { request, socket } = message as {
      request: IncomingMessage;
      socket: Socket;
    };
    const header = appendPeer(
      request.headers['x-forwarded-for'],
      socket.remoteAddress,
    );
    if (header) request.headers['x-forwarded-for'] = header;
  });
}
