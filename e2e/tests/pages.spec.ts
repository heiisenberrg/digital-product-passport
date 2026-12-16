import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
  liveProduct,
  noHorizontalScroll,
  scrollingBoxesHoldTheirContent,
} from './support';

interface Shown {
  name: string;
  path: string;
}

/**
 * Every page of the back office, one live product's editor tabs and first
 * version, and its public passport.
 */
async function pagesToCheck(page: Page): Promise<Shown[]> {
  const live = await liveProduct(page);
  const product = `/products/${live.product.id}`;
  return [
    { name: 'dashboard', path: '/dashboard' },
    { name: 'products', path: '/products' },
    { name: 'deleted products', path: '/products/deleted' },
    { name: 'new product', path: '/products/new' },
    { name: 'general information', path: `${product}/edit` },
    { name: 'materials', path: `${product}/materials` },
    { name: 'sustainability', path: `${product}/sustainability` },
    { name: 'certifications', path: `${product}/certifications` },
    { name: 'documents', path: `${product}/documents` },
    { name: 'images', path: `${product}/images` },
    { name: 'preview', path: `${product}/preview` },
    { name: 'version 1', path: `${product}/versions/1` },
    { name: 'passports', path: '/passports' },
    { name: 'analytics', path: '/analytics' },
    { name: 'users', path: '/users' },
    { name: 'categories', path: '/categories' },
    { name: 'organization', path: '/organization' },
    { name: 'audit log', path: '/organization/audit-log' },
    { name: 'settings', path: '/settings' },
    { name: 'public passport', path: `/passport/${live.publicId}` },
  ];
}

/** Waits until the page's data has arrived: nothing is still loading. */
async function settle(page: Page) {
  await page.waitForLoadState('networkidle');
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
}

/**
 * axe on the page, WCAG 2.2 A and AA. Serious and critical violations fail
 * the test, softly: every page is still checked. All of them go into the
 * report.
 */
async function checkAccessibility(
  page: Page,
  testInfo: TestInfo,
  label: string,
) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const violations = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => ({
      target: node.target.join(' '),
      summary: node.failureSummary,
    })),
  }));
  if (violations.length > 0) {
    await testInfo.attach(`axe ${label}`, {
      body: JSON.stringify(violations, null, 2),
      contentType: 'application/json',
    });
  }
  expect
    .soft(
      violations.filter(
        (violation) =>
          violation.impact === 'serious' || violation.impact === 'critical',
      ),
      `serious or critical axe violations on ${label}`,
    )
    .toEqual([]);
}

test.describe('accessibility', () => {
  test('the sign-in page', async ({ browser }, testInfo) => {
    // Signed out: a context without the saved session.
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    await page.goto('/login');
    await settle(page);
    await checkAccessibility(page, testInfo, 'sign-in');
    await context.close();
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`every page, ${scheme}`, async ({ page }, testInfo) => {
      await page.emulateMedia({ colorScheme: scheme });
      for (const shown of await pagesToCheck(page)) {
        await test.step(shown.name, async () => {
          await page.goto(shown.path);
          await settle(page);
          await checkAccessibility(page, testInfo, `${shown.name} (${scheme})`);
        });
      }
    });
  }
});

test.describe('layout', () => {
  for (const width of [375, 768, 1280]) {
    test(`every page fits ${width} px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      for (const shown of await pagesToCheck(page)) {
        await test.step(shown.name, async () => {
          await page.goto(shown.path);
          await settle(page);
          await noHorizontalScroll(page);
          await scrollingBoxesHoldTheirContent(page);
          await testInfo.attach(`${shown.name} at ${width} px`, {
            body: await page.screenshot({ fullPage: true }),
            contentType: 'image/png',
          });
        });
      }
    });
  }
});
