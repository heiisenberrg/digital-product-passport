import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { liveProduct } from './support';

/**
 * Italian, in the interface only: English for everyone until they choose
 * Italian with the EN | IT switch, which changes the words in place and is
 * remembered in the `locale` cookie. Data stays as it was written.
 */

/** Chooses Italian before the first page, as the switch would have. */
async function chooseItalian(context: BrowserContext, baseURL: string) {
  await context.addCookies([{ name: 'locale', value: 'it', url: baseURL }]);
}

/** Collects the page's console errors, to check there were none at the end. */
function consoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** The page's language, as the <html> element says it. */
function language(page: Page) {
  return page.locator('html');
}

/**
 * The sidebar's switch. The sidebar comes before the page, so its switch is
 * the first; the settings page has a second one.
 */
function sidebarSwitch(page: Page) {
  return page.getByRole('group', { name: /^(Language|Lingua)$/ }).first();
}

test.describe('English by default', () => {
  // A browser that prefers Italian still gets English: only the switch
  // changes the language.
  test.use({ locale: 'it-IT' });

  test('an Italian browser sees English until it chooses', async ({ page }) => {
    await page.goto('/products');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Products' }),
    ).toBeVisible();
    await expect(language(page)).toHaveAttribute('lang', 'en');
    await expect(
      page.getByRole('button', { name: 'English', pressed: true }).first(),
    ).toBeVisible();
  });
});

test.describe('the switch', () => {
  test('changes the words in place, without reloading', async ({ page }) => {
    const errors = consoleErrors(page);
    await page.goto('/products');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Products' }),
    ).toBeVisible();
    // Gone if the page reloads.
    await page.evaluate(() => {
      (window as unknown as { sameDocument: boolean }).sameDocument = true;
    });

    await sidebarSwitch(page).getByRole('button', { name: 'Italiano' }).click();

    await expect(
      page.getByRole('heading', { level: 1, name: 'Prodotti' }),
    ).toBeVisible();
    await expect(language(page)).toHaveAttribute('lang', 'it');
    await expect(
      page.getByRole('link', { name: 'Passaporti', exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => (window as unknown as { sameDocument?: boolean }).sameDocument,
      ),
      'the same page, not a reload',
    ).toBe(true);
    expect(page.url()).toMatch(/\/products$/);
    expect(errors).toEqual([]);
  });

  test('is remembered after a reload', async ({ page }) => {
    await page.goto('/products');
    await sidebarSwitch(page).getByRole('button', { name: 'Italiano' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Prodotti' }),
    ).toBeVisible();

    await page.reload();

    await expect(
      page.getByRole('heading', { level: 1, name: 'Prodotti' }),
    ).toBeVisible();
    await expect(language(page)).toHaveAttribute('lang', 'it');
    // The page was hidden only until it was in Italian.
    await expect(language(page)).not.toHaveAttribute('data-locale-pending');
    await expect(page.locator('body')).toBeVisible();

    // And back to English.
    await sidebarSwitch(page).getByRole('button', { name: 'English' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Products' }),
    ).toBeVisible();
    await expect(language(page)).toHaveAttribute('lang', 'en');
  });

  test('keeps what was typed', async ({ page }) => {
    await page.goto('/products/new');
    const name = page.getByRole('textbox', { name: /^Product name/ });
    await name.fill('Giacca di prova');

    await sidebarSwitch(page).getByRole('button', { name: 'Italiano' }).click();

    await expect(
      page.getByRole('textbox', { name: /^Nome del prodotto/ }),
    ).toHaveValue('Giacca di prova');
  });
});

test.describe('in Italian', () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await chooseItalian(context, baseURL!);
  });

  test('the menu and the pages', async ({ page }) => {
    const errors = consoleErrors(page);
    const nav = page.getByRole('navigation');
    await page.goto('/dashboard');
    for (const name of ['Prodotti', 'Passaporti', 'Analisi']) {
      await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
    }

    await nav.getByRole('link', { name: 'Passaporti', exact: true }).click();
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Passaporti dei prodotti',
      }),
    ).toBeVisible();

    await nav.getByRole('link', { name: 'Prodotti', exact: true }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Prodotti' }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the editor', async ({ page }) => {
    const live = await liveProduct(page);
    await page.goto(`/products/${live.product.id}/edit`);
    const sections = page.getByRole('navigation', {
      name: 'Sezioni dell’editor',
    });
    for (const name of ['Materiali', 'Sostenibilità', 'Anteprima']) {
      await expect(
        sections.getByRole('link', { name, exact: true }),
      ).toBeVisible();
    }
    // The product's own words stay as written.
    await expect(
      page.getByRole('textbox', { name: /^Nome del prodotto/ }),
    ).toHaveValue(live.product.name);
  });

  test('the public passport and its PDF', async ({ page }) => {
    const errors = consoleErrors(page);
    const live = await liveProduct(page);
    await page.goto(`/passport/${live.publicId}`);

    await expect(
      page.getByText('Informazioni sul prodotto').first(),
    ).toBeVisible();
    await expect(language(page)).toHaveAttribute('lang', 'it');

    // The PDF is asked for in Italian.
    const pdf = page.waitForResponse((response) =>
      response.url().includes(`/passport/${live.publicId}/pdf`),
    );
    await page.getByRole('button', { name: /^PDF/ }).click();
    const response = await pdf;
    expect(new URL(response.url()).searchParams.get('lang')).toBe('it');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/pdf');

    // The visitor can switch back on the page itself.
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByText('Product information').first()).toBeVisible();
    await expect(language(page)).toHaveAttribute('lang', 'en');
    expect(errors).toEqual([]);
  });

  test('a page whose JavaScript fails still shows, after a second', async ({
    page,
  }) => {
    // The pre-paint script hides the page until React has put it in
    // Italian; without the app's JavaScript, the CSS shows it anyway.
    await page.route('**/_next/static/chunks/**', (route) => route.abort());
    await page.goto('/login', { waitUntil: 'domcontentloaded' });

    await expect(language(page)).toHaveAttribute('data-locale-pending', '');
    await expect
      .poll(
        () => page.evaluate(() => getComputedStyle(document.body).visibility),
        { timeout: 3_000 },
      )
      .toBe('visible');
  });
});
