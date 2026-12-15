import { createHash } from 'node:crypto';
import { BlockList, isIPv4 } from 'node:net';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { regionOf, type Visitor } from './visitor.js';

/**
 * Where a visitor is, roughly: a country of the countries table, or null when
 * it can't be told. A real GeoIP lookup can take MockGeoLocator's place.
 */
export abstract class GeoLocator {
  abstract countryOf(visitor: Visitor): Promise<string | null>;
}

/**
 * Stands in for a GeoIP database, as the brief allows. The region of the
 * browser's language comes first ("it-IT" → IT); otherwise the address is
 * hashed onto the known countries, so one address always gives the same
 * country. Loopback and private addresses can't be placed.
 */
@Injectable()
export class MockGeoLocator extends GeoLocator {
  private codes: Promise<string[]> | undefined;

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async countryOf(visitor: Visitor): Promise<string | null> {
    return mockCountry(visitor, await this.knownCodes());
  }

  /** The countries table, read once. A failed read is tried again next time. */
  private knownCodes(): Promise<string[]> {
    this.codes ??= this.prisma.country
      .findMany({ select: { code: true }, orderBy: { code: 'asc' } })
      .then((rows) => rows.map((row) => row.code))
      .catch((error: unknown) => {
        this.codes = undefined;
        throw error;
      });
    return this.codes;
  }
}

/** MockGeoLocator's rule, given the known country codes in a fixed order. */
export function mockCountry(
  { ip, language }: Pick<Visitor, 'ip' | 'language'>,
  codes: readonly string[],
): string | null {
  const region = language ? regionOf(language) : null;
  if (region && codes.includes(region)) return region;
  if (!ip || codes.length === 0 || !isPublic(ip)) return null;
  const digest = createHash('sha256').update(ip).digest();
  return codes[digest.readUInt32BE(0) % codes.length] ?? null;
}

/** Addresses no GeoIP database could place: loopback, private, link-local. */
const NOT_PUBLIC = new BlockList();
NOT_PUBLIC.addSubnet('127.0.0.0', 8, 'ipv4');
NOT_PUBLIC.addSubnet('10.0.0.0', 8, 'ipv4');
NOT_PUBLIC.addSubnet('172.16.0.0', 12, 'ipv4');
NOT_PUBLIC.addSubnet('192.168.0.0', 16, 'ipv4');
NOT_PUBLIC.addSubnet('169.254.0.0', 16, 'ipv4');
NOT_PUBLIC.addSubnet('0.0.0.0', 8, 'ipv4');
NOT_PUBLIC.addAddress('::1', 'ipv6');
NOT_PUBLIC.addAddress('::', 'ipv6');
NOT_PUBLIC.addSubnet('fc00::', 7, 'ipv6');
NOT_PUBLIC.addSubnet('fe80::', 10, 'ipv6');

function isPublic(ip: string): boolean {
  // "::ffff:127.0.0.1" is an IPv4 address written as IPv6.
  const mapped = ip.toLowerCase().startsWith('::ffff:') ? ip.slice(7) : null;
  if (mapped && isIPv4(mapped)) return !NOT_PUBLIC.check(mapped, 'ipv4');
  return !NOT_PUBLIC.check(ip, isIPv4(ip) ? 'ipv4' : 'ipv6');
}
