import { isIPv4 } from 'node:net';
import { Injectable } from '@nestjs/common';
import ip3country from 'ip3country';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Visitor } from './visitor.js';

export abstract class GeoLocator {
  abstract countryOf(visitor: Visitor): Promise<string | null>;
}

// Load the bundled IP2Location LITE snapshot once, before serving traffic.
// No visitor address leaves the API. A VPN or relay can hide the real country.
ip3country.init();

export function countryFromIp(ip: string | null): string | null {
  const address = ip?.replace(/^::ffff:/i, '');
  if (!address || !isIPv4(address)) return null;
  return ip3country.lookupStr(address) ?? null;
}

@Injectable()
export class IpGeoLocator extends GeoLocator {
  private codes: Promise<Set<string>> | undefined;

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async countryOf({ ip }: Visitor): Promise<string | null> {
    const code = countryFromIp(ip);
    if (!code) return null;
    // The scan's country must exist in the application's reference table.
    this.codes ??= this.prisma.country
      .findMany({ select: { code: true } })
      .then((rows) => new Set(rows.map((row) => row.code)))
      .catch((error: unknown) => {
        this.codes = undefined;
        throw error;
      });
    return (await this.codes).has(code) ? code : null;
  }
}
