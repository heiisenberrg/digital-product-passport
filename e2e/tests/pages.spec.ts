import AxeBuilder from '@axe-core/playwright';
import {
  type Browser,
  expect,
  test,
  type Page,
  type TestInfo,
} from '@playwright/test';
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

/** axe on every page, in one colour scheme. `label` names the run in the report. */
async function everyPageIsAccessible(
  page: Page,
  testInfo: TestInfo,
  scheme: 'light' | 'dark',
  label: string,
) {
  await page.emulateMedia({ colorScheme: scheme });
  for (const shown of await pagesToCheck(page)) {
    await test.step(shown.name, async () => {
      await page.goto(shown.path);
      await settle(page);
      await checkAccessibility(page, testInfo, `${shown.name} (${label})`);
    });
  }
}

/** Every page at one width: nothing wider than the window, nothing escaping. */
async function everyPageFits(
  page: Page,
  testInfo: TestInfo,
  width: number,
  label: string,
) {
  await page.setViewportSize({ width, height: 900 });
  for (const shown of await pagesToCheck(page)) {
    await test.step(shown.name, async () => {
      await page.goto(shown.path);
      await settle(page);
      await noHorizontalScroll(page);
      await scrollingBoxesHoldTheirContent(page);
      await testInfo.attach(`${shown.name} at ${label}`, {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png',
      });
    });
  }
}

/** The sign-in page, signed out: a context without the saved session. */
async function signInIsAccessible(
  browser: Browser,
  testInfo: TestInfo,
  baseURL: string,
  locale: 'en' | 'it',
) {
  const context = await browser.newContext({ storageState: undefined });
  if (locale === 'it') {
    await context.addCookies([{ name: 'locale', value: 'it', url: baseURL }]);
  }
  const page = await context.newPage();
  await page.goto('/login');
  await settle(page);
  await checkAccessibility(page, testInfo, `sign-in (${locale})`);
  await context.close();
}

test.describe('accessibility', () => {
  test('the sign-in page', async ({ browser, baseURL }, testInfo) => {
    await signInIsAccessible(browser, testInfo, baseURL!, 'en');
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`every page, ${scheme}`, async ({ page }, testInfo) => {
      await everyPageIsAccessible(page, testInfo, scheme, scheme);
    });
  }
});

test.describe('layout', () => {
  for (const width of [375, 768, 1280]) {
    test(`every page fits ${width} px`, async ({ page }, testInfo) => {
      await everyPageFits(page, testInfo, width, `${width} px`);
    });
  }

  // The design's widest frame: the table and the selected passport side by
  // side, and nothing scrolls sideways, not even the table inside its card.
  test('the passports table fits beside its panel at 1440 px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/passports');
    await settle(page);
    await noHorizontalScroll(page);
    await scrollingBoxesHoldTheirContent(page);

    const table = page.getByRole('table', { name: 'Passports' });
    const tableBox = await table.boundingBox();
    const panelBox = await page.getByRole('complementary').boundingBox();
    expect(panelBox!.x, 'the panel beside the table').toBeGreaterThan(
      tableBox!.x,
    );
    const { scrollWidth, clientWidth } = await table.evaluate((element) => ({
      scrollWidth: element.parentElement!.scrollWidth,
      clientWidth: element.parentElement!.clientWidth,
    }));
    expect(scrollWidth, 'the table’s scroll box').toBeLessThanOrEqual(
      clientWidth,
    );
  });
});

// A browser with scripts off gets the server's HTML and nothing else: the
// public passport must be whole in it. Motion is allowed, as the strictest case.
test.describe('without scripts', () => {
  test('the public passport shows every section', async ({
    page,
    browser,
    baseURL,
  }) => {
    const live = await liveProduct(page);
    const visitor = await browser.newContext({
      baseURL,
      javaScriptEnabled: false,
      reducedMotion: 'no-preference',
    });
    const passport = await visitor.newPage();

    await passport.goto(`/passport/${live.publicId}`);

    await expect(passport.getByRole('heading', { level: 1 })).toBeVisible();
    for (const name of [
      'Product information',
      'Sustainability',
      'Passport information',
    ]) {
      await expect(passport.getByRole('heading', { name }), name).toBeVisible();
    }
    await expect(passport.locator('[aria-busy="true"]')).toHaveCount(0);
    await visitor.close();
  });

  test('an unknown passport link says so', async ({ browser, baseURL }) => {
    const visitor = await browser.newContext({
      baseURL,
      javaScriptEnabled: false,
    });
    const passport = await visitor.newPage();

    await passport.goto('/passport/00000000-0000-4000-8000-000000000000');

    await expect(
      passport.getByRole('heading', { name: 'We can’t find this passport' }),
    ).toBeVisible();
    await visitor.close();
  });

  test('the status page shows the server’s check', async ({
    browser,
    baseURL,
  }) => {
    const visitor = await browser.newContext({
      baseURL,
      javaScriptEnabled: false,
    });
    const status = await visitor.newPage();

    await status.goto('/status');

    await expect(
      status.getByRole('heading', { level: 1, name: 'System status' }),
    ).toBeVisible();
    await expect(status.getByText('From the server')).toBeVisible();
    await visitor.close();
  });
});

// Italian words are longer: the same checks with the interface in Italian.
test.describe('in Italian', () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([{ name: 'locale', value: 'it', url: baseURL! }]);
  });

  test('the sign-in page is accessible', async ({
    browser,
    baseURL,
  }, testInfo) => {
    await signInIsAccessible(browser, testInfo, baseURL!, 'it');
  });

  test('every page is accessible', async ({ page }, testInfo) => {
    await everyPageIsAccessible(page, testInfo, 'light', 'light, Italian');
  });

  for (const width of [375, 1280]) {
    test(`every page fits ${width} px`, async ({ page }, testInfo) => {
      await everyPageFits(page, testInfo, width, `${width} px, Italian`);
    });
  }
});
