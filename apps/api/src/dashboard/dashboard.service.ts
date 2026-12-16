import { Injectable } from '@nestjs/common';
import {
  AnalyticsService,
  organizationScans,
} from '../analytics/analytics.service.js';
import { isoDay, toDate } from '../common/dates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Dashboard } from './dashboard.schemas.js';

/** The dashboard's chart: the last 7 days. */
const WEEK = 7 as const;

/**
 * The dashboard's totals, its week of scans, the most viewed products ever
 * and what needs attention. Days follow the organization's calendar.
 */
@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly analytics: AnalyticsService,
  ) {}

  async summary(organizationId: string, now = new Date()): Promise<Dashboard> {
    const { timezone } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { timezone: true },
    });
    const bounds = await this.analytics.bounds(timezone, WEEK, now);
    const product = { organizationId, deletedAt: null };
    const scans = { organizationId };

    const [
      products,
      addedThisMonth,
      live,
      created,
      viewsTotal,
      thisWeek,
      previousWeek,
      today,
      week,
      topProducts,
      expiredCertifications,
      draftsMissingSustainability,
    ] = await Promise.all([
      this.prisma.product.count({ where: product }),
      this.prisma.product.count({
        where: { ...product, createdAt: { gte: bounds.monthStart } },
      }),
      // Deleting a product withdraws its passport; this holds even if one wasn't.
      this.prisma.passport.count({
        where: {
          organizationId,
          status: 'ACTIVE',
          product: { deletedAt: null },
        },
      }),
      this.prisma.passport.count({ where: { organizationId } }),
      this.prisma.scanEvent.count({ where: scans }),
      this.prisma.scanEvent.count({
        where: { ...scans, occurredAt: { gte: bounds.weekStart } },
      }),
      this.prisma.scanEvent.count({
        where: {
          ...scans,
          occurredAt: { gte: bounds.previousWeekStart, lt: bounds.weekStart },
        },
      }),
      this.prisma.scanEvent.count({
        where: { ...scans, occurredAt: { gte: bounds.todayStart } },
      }),
      this.analytics.daily(
        organizationScans(organizationId),
        timezone,
        bounds,
        WEEK,
      ),
      this.analytics.topProducts(scans),
      this.prisma.certification.findMany({
        where: { product, expiryDate: { lt: toDate(bounds.today) } },
        orderBy: [{ expiryDate: 'desc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          expiryDate: true,
          product: { select: { id: true, name: true } },
        },
      }),
      this.prisma.product.findMany({
        where: {
          ...product,
          status: 'DRAFT',
          OR: [
            { sustainability: { is: null } },
            {
              sustainability: {
                is: {
                  OR: [
                    { carbonFootprintKgCo2e: null },
                    { waterConsumptionLiters: null },
                    { recycledContentPct: null },
                    { repairabilityScore: null },
                    { isRecyclable: null },
                  ],
                },
              },
            },
          ],
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true },
      }),
    ]);

    return {
      timeZone: timezone,
      products: { total: products, addedThisMonth },
      passports: { live, created, withdrawn: created - live },
      views: { total: viewsTotal, thisWeek, previousWeek, today },
      week,
      topProducts,
      attention: {
        expiredCertifications: expiredCertifications.flatMap((certification) =>
          certification.expiryDate
            ? [
                {
                  id: certification.id,
                  name: certification.name,
                  expiryDate: isoDay(certification.expiryDate),
                  product: certification.product,
                },
              ]
            : [],
        ),
        draftsMissingSustainability,
      },
    };
  }
}
