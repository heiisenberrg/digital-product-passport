import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { appendPeer, forwardPeerAddresses } from './forwarded-for';

describe('appendPeer', () => {
  it('is the peer alone when the client sent no header', () => {
    expect(appendPeer(undefined, '203.0.113.7')).toBe('203.0.113.7');
    expect(appendPeer('  ', '203.0.113.7')).toBe('203.0.113.7');
  });

  it('keeps what the client sent in front of the peer', () => {
    expect(appendPeer('198.51.100.1', '203.0.113.7')).toBe(
      '198.51.100.1, 203.0.113.7',
    );
    expect(appendPeer(['198.51.100.1', '198.51.100.2'], '203.0.113.7')).toBe(
      '198.51.100.1, 198.51.100.2, 203.0.113.7',
    );
  });

  it('writes an IPv4 peer of an IPv6 socket as IPv4, and keeps IPv6', () => {
    expect(appendPeer(undefined, '::ffff:203.0.113.7')).toBe('203.0.113.7');
    expect(appendPeer(undefined, '2001:db8::1')).toBe('2001:db8::1');
  });

  it('leaves the header alone when the peer is unknown', () => {
    expect(appendPeer('198.51.100.1', undefined)).toBe('198.51.100.1');
    expect(appendPeer(undefined, undefined)).toBeUndefined();
  });
});

describe('forwardPeerAddresses', () => {
  let server: Server;
  let url: string;

  beforeAll(async () => {
    forwardPeerAddresses();
    forwardPeerAddresses(); // a second call adds nothing twice
    server = createServer((request, response) => {
      response.end(request.headers['x-forwarded-for'] ?? '');
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('adds the address the request came from before the server sees it', async () => {
    const response = await fetch(url);
    expect(await response.text()).toBe('127.0.0.1');
  });

  it('keeps a header the client made up in front, where the API ignores it', async () => {
    const response = await fetch(url, {
      headers: { 'X-Forwarded-For': '198.51.100.1' },
    });
    expect(await response.text()).toBe('198.51.100.1, 127.0.0.1');
  });
});
