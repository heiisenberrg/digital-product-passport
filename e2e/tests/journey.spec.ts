import { expect, test, type Page } from '@playwright/test';
import { pngImage, uniqueSku } from './support';

/** Opens one of the product editor's tabs. */
async function openSection(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Editor sections' })
    .getByRole('link', { name, exact: true })
    .click();
}

async function saveChanges(page: Page) {
  const save = page.getByRole('button', { name: 'Save changes' });
  await save.click();
  // Saved: nothing is left to save.
  await expect(save).toBeDisabled();
}

test('a new product becomes a published passport that is scanned and counted', async ({
  page,
}) => {
  const sku = uniqueSku();
  const name = `E2E Trail Jacket ${sku}`;
  let productId = '';
  let publicId = '';

  await test.step('create the product', async () => {
    await page.goto('/products');
    await page.getByRole('link', { name: 'New product' }).click();
    await expect(page).toHaveURL(/\/products\/new$/);

    // By accessible name: the labels also hold a hidden "required" mark.
    await page.getByRole('textbox', { name: 'Product name' }).fill(name);
    await page.getByRole('textbox', { name: 'SKU', exact: true }).fill(sku);
    await page
      .getByRole('textbox', { name: 'Serial number' })
      .fill(`${sku}-0001`);
    await page
      .getByRole('combobox', { name: 'Category' })
      .selectOption({ label: 'Apparel' });
    await page
      .getByRole('textbox', { name: /^Production date/ })
      .fill('2026-09-14');
    await page
      .getByRole('combobox', { name: /^Country of origin/ })
      .selectOption({ label: 'Portugal' });
    await page
      .getByRole('textbox', { name: /^Description/ })
      .fill('A waterproof shell, made by the end-to-end test.');
    await page.getByRole('button', { name: 'Create product' }).click();

    await expect(page).toHaveURL(/\/products\/[0-9a-f-]{36}\/edit$/);
    productId = /\/products\/([0-9a-f-]{36})\//.exec(page.url())![1]!;
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  });

  await test.step('add its materials', async () => {
    await openSection(page, 'Materials');
    await page.getByRole('button', { name: 'Add material' }).click();
    await page
      .getByRole('textbox', { name: 'Name of material 1' })
      .fill('Recycled polyamide');
    await page
      .getByRole('textbox', { name: 'Percentage for Recycled polyamide' })
      .fill('100');
    await expect(
      page.getByRole('meter', { name: 'Material total' }),
    ).toHaveAttribute('aria-valuenow', '100');
    await saveChanges(page);
  });

  await test.step('fill in its sustainability figures', async () => {
    await openSection(page, 'Sustainability');
    await page.getByRole('textbox', { name: /^Carbon footprint/ }).fill('14.2');
    await page.getByRole('textbox', { name: /^Water consumption/ }).fill('86');
    await page.getByRole('textbox', { name: /^Recycled material/ }).fill('76');
    await page
      .getByRole('textbox', { name: /^Repairability score/ })
      .fill('8.4');
    await page.getByRole('radio', { name: 'Yes' }).check();
    await saveChanges(page);
  });

  await test.step('upload a cover image', async () => {
    await openSection(page, 'Images');
    const chooser = page.waitForEvent('filechooser');
    await page
      .getByRole('button', { name: 'Choose a file for the cover image' })
      .click();
    await (
      await chooser
    ).setFiles({
      name: 'cover.png',
      mimeType: 'image/png',
      buffer: pngImage(),
    });
    // Uploaded: the zone now offers to replace it.
    await expect(
      page.getByRole('button', {
        name: 'Choose a file to replace the cover image',
      }),
    ).toBeVisible();
  });

  await test.step('preview it', async () => {
    await openSection(page, 'Preview');
    const preview = page.getByRole('region', { name: 'Passport preview' });
    await expect(
      preview.getByRole('heading', { level: 1, name }),
    ).toBeVisible();
    await expect(preview.getByText('Preview', { exact: true })).toBeVisible();
  });

  await test.step('publish it', async () => {
    await page.getByRole('button', { name: 'Publish v1' }).click();
    const dialog = page.getByRole('dialog', { name: `Publish ${name}?` });
    await dialog.getByRole('button', { name: 'Publish v1' }).click();

    const live = page.getByRole('dialog', { name: 'Version 1 is live' });
    const open = live.getByRole('link', { name: 'Open passport' });
    await expect(open).toBeVisible();
    publicId = /\/passport\/([0-9a-f-]{36})/.exec(
      (await open.getAttribute('href')) ?? '',
    )![1]!;
    await live.press('Escape');
    await expect(
      page.getByText('Published · v1').filter({ visible: true }).first(),
    ).toBeVisible();
  });

  await test.step('the public passport shows it, verified', async () => {
    await page.goto(`/passport/${publicId}`);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    // Visible ones only: a streamed section can leave a hidden copy behind.
    await expect(
      page.getByText('Verified Product').filter({ visible: true }),
    ).toBeVisible();

    const pdf = await page.request.get(`/passport/${publicId}/pdf`);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()['content-type']).toBe('application/pdf');
  });

  await test.step('a QR scan opens it and is counted', async () => {
    await page.goto(`/q/${publicId}`);
    await expect(page).toHaveURL(new RegExp(`/passport/${publicId}`));

    await page.goto(`/analytics?product=${productId}`);
    const figures = page.getByRole('region', {
      name: `Scan figures for ${name}`,
    });
    await expect(figures).toBeVisible();
    const weekly = /Weekly scans\s*(\d+)/.exec(await figures.innerText());
    expect(Number(weekly?.[1])).toBeGreaterThanOrEqual(1);
  });
});
