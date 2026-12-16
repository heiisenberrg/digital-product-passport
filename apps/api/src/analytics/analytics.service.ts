import { Injectable } from '@nestjs/common';
import { NotFoundError } from '../common/errors/domain-errors.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Analytics } from './analytics.schemas.js';
import {
  breakdown,
  type DailyScans,
  dailyAverage,
  daysEnding,
  peakOf,
} from './summaries.js';

type Days = Analytics['days'];

/** How many products "Most viewed products" lists. */
const TOP_PRODUCTS = 10;
/** How many scans "Latest scans" lists. */
const LATEST_SCANS = 20;

/** Where today, the last 7 days and the period start, where the organization is. */
export interface Bounds {
  /** Today's date there, YYYY-MM-DD. */
  today: string;
  todayStart: Date;
  /** The last 7 days, today included. */
  weekStart: Date;
  /** The 7 days before those. */
  previousWeekStart: Date;
  /** The first of this month. */
  monthStart: Date;
  periodStart: Date;
}

/** Which scans to count: an organization's, or one product's. */
export interface ScanScope {
  where: Prisma.ScanEventWhereInput;
  /** The same, as a condition on scan_events in SQL. */
  sql: Prisma.Sql;
}

/** All of the organization's scans. */
export function organizationScans(organizationId: string): ScanScope {
  return {
    where: { organizationId },
    sql: Prisma.sql`organization_id = ${organizationId}::uuid`,
  };
}

/** One product's scans: its passport's, none if it was never published. */
function productScans(
  organizationId: string,
  passportId: string | null,
): ScanScope {
  if (!passportId) return { where: { id: { in: [] } }, sql: Prisma.sql`false` };
  return {
    where: { organizationId, passportId },
    sql: Prisma.sql`organization_id = ${organizationId}::uuid AND passport_id = ${passportId}::uuid`,
  };
}

/**
 * The Analytics page's figures, from the scan events: QR scans and direct
 * visits alike, withdrawn passports' included. Days follow the
 * organization's calendar (its time zone), not the server's. The dashboard
 * uses its bounds, daily series and most viewed products too.
 */
@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The organization's figures for the period, or with productId one
   * product's: the same figures, from its passport's scans only.
   */
  async summary(
    organizationId: string,
    days: Days,
    productId?: string,
    now = new Date(),
  ): Promise<Analytics> {
    const [{ timezone }, product] = await Promise.all([
      this.prisma.organization.findUniqueOrThrow({
        where: { id: organizationId },
        select: { timezone: true },
      }),
      productId ? this.product(organizationId, productId) : null,
    ]);
    const scope = product
      ? productScans(organizationId, product.passport?.id ?? null)
      : organizationScans(organizationId);
    const bounds = await this.bounds(timezone, days, now);
    const inPeriod: Prisma.ScanEventWhereInput = {
      ...scope.where,
      occurredAt: { gte: bounds.periodStart },
    };

    const [scansToday, scansThisWeek, last, daily, values, topProducts] =
      await Promise.all([
        this.prisma.scanEvent.count({
          where: { ...scope.where, occurredAt: { gte: bounds.todayStart } },
        }),
        this.prisma.scanEvent.count({
          where: { ...scope.where, occurredAt: { gte: bounds.weekStart } },
        }),
        this.prisma.scanEvent.findFirst({
          where: scope.where,
          orderBy: { occurredAt: 'desc' },
          select: { occurredAt: true },
        }),
        this.daily(scope, timezone, bounds, days),
        this.valueCounts(inPeriod),
        this.topProducts(inPeriod),
      ]);
    const countryNames = await this.countryNames(values.countries);
    const scans = daily.reduce((sum, day) => sum + day.qr + day.direct, 0);

    return {
      timeZone: timezone,
      days,
      product: product && {
        id: product.id,
        name: product.name,
        sku: product.sku,
        serialNumber: product.serialNumber,
      },
      scansToday,
      lastScanAt: last?.occurredAt.toISOString() ?? null,
      scansThisWeek,
      scans,
      daily,
      dailyAverage: dailyAverage(scans, days),
      peak: peakOf(daily),
      countriesReached: values.countries.filter((row) => row.value !== null)
        .length,
      topProducts,
      countries: breakdown(
        values.countries,
        (code) => countryNames.get(code) ?? code,
      ),
      browsers: breakdown(values.browsers),
      operatingSystems: breakdown(values.operatingSystems),
      languages: breakdown(values.languages),
      latestScans: await this.latestScans(scope.where),
    };
  }

  /** Local midnights, computed by Postgres so daylight saving is right. */
  async bounds(timeZone: string, days: Days, now: Date): Promise<Bounds> {
    const rows = await this.prisma.$queryRaw<
      {
        today: string;
        today_start: Date;
        week_start: Date;
        previous_week_start: Date;
        month_start: Date;
        period_start: Date;
      }[]
    >`
      SELECT to_char(d, 'YYYY-MM-DD') AS today,
             d::timestamp AT TIME ZONE ${timeZone}::text AS today_start,
             (d - 6)::timestamp AT TIME ZONE ${timeZone}::text AS week_start,
             (d - 13)::timestamp AT TIME ZONE ${timeZone}::text AS previous_week_start,
             date_trunc('month', d)::timestamp AT TIME ZONE ${timeZone}::text AS month_start,
             (d - ${days - 1}::int)::timestamp AT TIME ZONE ${timeZone}::text AS period_start
      FROM (SELECT (${now}::timestamptz AT TIME ZONE ${timeZone}::text)::date AS d) AS local`;
    const row = rows[0];
    if (!row) throw new Error('The period’s bounds came back empty.');
    return {
      today: row.today,
      todayStart: row.today_start,
      weekStart: row.week_start,
      previousWeekStart: row.previous_week_start,
      monthStart: row.month_start,
      periodStart: row.period_start,
    };
  }

  /** Scans per local day of the period, days without any included. */
  async daily(
    scope: ScanScope,
    timeZone: string,
    bounds: Bounds,
    days: Days,
  ): Promise<DailyScans[]> {
    const rows = await this.prisma.$queryRaw<
      { date: string; qr: bigint; direct: bigint }[]
    >`
      SELECT to_char(occurred_at AT TIME ZONE ${timeZone}::text, 'YYYY-MM-DD') AS date,
             count(*) FILTER (WHERE source = 'QR') AS qr,
             count(*) FILTER (WHERE source = 'DIRECT') AS direct
      FROM scan_events
      WHERE ${scope.sql}
        AND occurred_at >= ${bounds.periodStart}
      GROUP BY 1`;
    const byDate = new Map(rows.map((row) => [row.date, row]));
    return daysEnding(bounds.today, days).map((date) => {
      const row = byDate.get(date);
      return {
        date,
        qr: Number(row?.qr ?? 0),
        direct: Number(row?.direct ?? 0),
      };
    });
  }

  /** How many of the period's scans had each country, browser, system and language. */
  private async valueCounts(where: Prisma.ScanEventWhereInput) {
    const [countries, browsers, systems, languages] = await Promise.all([
      this.prisma.scanEvent.groupBy({
        by: ['countryCode'],
        where,
        _count: { _all: true },
      }),
      this.prisma.scanEvent.groupBy({
        by: ['browser'],
        where,
        _count: { _all: true },
      }),
      this.prisma.scanEvent.groupBy({
        by: ['os'],
        where,
        _count: { _all: true },
      }),
      this.prisma.scanEvent.groupBy({
        by: ['language'],
        where,
        _count: { _all: true },
      }),
    ]);
    return {
      countries: countries.map((row) => ({
        value: row.countryCode,
        count: row._count._all,
      })),
      browsers: browsers.map((row) => ({
        value: row.browser,
        count: row._count._all,
      })),
      operatingSystems: systems.map((row) => ({
        value: row.os,
        count: row._count._all,
      })),
      languages: languages.map((row) => ({
        value: row.language,
        count: row._count._all,
      })),
    };
  }

  /** The product, deleted or not, with its passport's id. */
  private async product(organizationId: string, id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, organizationId },
      select: {
        id: true,
        name: true,
        sku: true,
        serialNumber: true,
        passport: { select: { id: true } },
      },
    });
    if (!product) throw new NotFoundError('Product');
    return product;
  }

  private async countryNames(
    rows: { value: string | null }[],
  ): Promise<Map<string, string>> {
    const codes = rows.flatMap((row) => (row.value ? [row.value] : []));
    if (codes.length === 0) return new Map();
    const countries = await this.prisma.country.findMany({
      where: { code: { in: codes } },
      select: { code: true, name: true },
    });
    return new Map(countries.map((country) => [country.code, country.name]));
  }

  /** The most viewed products among these scans, deleted ones left out. */
  async topProducts(
    where: Prisma.ScanEventWhereInput,
  ): Promise<Analytics['topProducts']> {
    const byPassport = await this.prisma.scanEvent.groupBy({
      by: ['passportId'],
      where,
      _count: { _all: true },
    });
    if (byPassport.length === 0) return [];
    const views = new Map(
      byPassport.map((row) => [row.passportId, row._count._all]),
    );
    const passports = await this.prisma.passport.findMany({
      where: { id: { in: [...views.keys()] }, product: { deletedAt: null } },
      select: { id: true, product: { select: { id: true, name: true } } },
    });
    return passports
      .map((passport) => ({
        id: passport.product.id,
        name: passport.product.name,
        views: views.get(passport.id) ?? 0,
      }))
      .sort((a, b) => b.views - a.views || a.name.localeCompare(b.name))
      .slice(0, TOP_PRODUCTS);
  }

  private async latestScans(
    where: Prisma.ScanEventWhereInput,
  ): Promise<Analytics['latestScans']> {
    const rows = await this.prisma.scanEvent.findMany({
      where,
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      take: LATEST_SCANS,
      select: {
        id: true,
        occurredAt: true,
        source: true,
        browser: true,
        browserVersion: true,
        os: true,
        osVersion: true,
        language: true,
        country: { select: { code: true, name: true } },
        passport: {
          select: { product: { select: { id: true, name: true } } },
        },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      occurredAt: row.occurredAt.toISOString(),
      source: row.source,
      product: row.passport.product,
      country: row.country,
      browser: row.browser,
      browserVersion: row.browserVersion,
      os: row.os,
      osVersion: row.osVersion,
      language: row.language,
    }));
  }
}
