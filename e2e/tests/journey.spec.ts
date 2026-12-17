import { expect, test, type Locator, type Page } from '@playwright/test';
import { pdfFile, pngImage, uniqueSku } from './support';

// With motion, as people see it: the one test that sees the motion end. The
// others run with "reduce motion" (playwright.config.ts), in the final state at
// once, so a start state that never ends (a QR code left covered, a section
// left see-through) would pass them all.
test.use({ reducedMotion: 'no-preference' });

/** The element's computed value of a CSS property, as the browser has it now. */
function cssOf(target: Locator, property: 'clipPath' | 'opacity') {
  return () =>
    target.evaluate(
      (element, name) => getComputedStyle(element)[name],
      property,
    );
}

/** Chooses a file through the button that opens the file picker. */
async function chooseFile(
  page: Page,
  button: Locator,
  file: { name: string; mimeType: string; buffer: Buffer },
) {
  const chooser = page.waitForEvent('filechooser');
  await button.click();
  await (await chooser).setFiles(file);
}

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

  await test.step('upload a cover image and a gallery picture', async () => {
    await openSection(page, 'Images');
    await chooseFile(
      page,
      page.getByRole('button', { name: 'Choose a file for the cover image' }),
      { name: 'cover.png', mimeType: 'image/png', buffer: pngImage() },
    );
    // Uploaded: the zone now offers to replace it.
    await expect(
      page.getByRole('button', {
        name: 'Choose a file to replace the cover image',
      }),
    ).toBeVisible();

    await chooseFile(
      page,
      page.getByRole('button', { name: 'Choose files for the gallery' }),
      { name: 'detail.png', mimeType: 'image/png', buffer: pngImage(48, 64) },
    );
    await expect(
      page.getByRole('button', { name: 'Remove image 1' }),
    ).toBeVisible();
  });

  await test.step('add a certification with its certificate', async () => {
    await openSection(page, 'Certifications');
    await page.getByRole('button', { name: 'Add certification' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add certification' });
    await dialog
      .getByRole('textbox', { name: /^Certification name/ })
      .fill('Global Recycled Standard');
    await dialog
      .getByRole('textbox', { name: /^Issuing authority/ })
      .fill('Control Union');
    await dialog
      .getByRole('textbox', { name: /^Issue date/ })
      .fill('2026-03-01');
    await chooseFile(
      page,
      dialog.getByRole('button', { name: 'Choose a file for the certificate' }),
      {
        name: 'grs.pdf',
        mimeType: 'application/pdf',
        buffer: pdfFile('Global Recycled Standard'),
      },
    );
    await dialog.getByRole('button', { name: 'Add certification' }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole('article', { name: 'Global Recycled Standard' }),
    ).toBeVisible();
  });

  await test.step('attach its user manual', async () => {
    await openSection(page, 'Documents');
    await chooseFile(
      page,
      page.getByRole('button', { name: 'Choose a file for the user manual' }),
      {
        name: 'manual.pdf',
        mimeType: 'application/pdf',
        buffer: pdfFile('User manual'),
      },
    );
    // Saved at once: the slot can now be emptied.
    await expect(
      page.getByRole('button', { name: 'Remove user manual' }),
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
    // The QR code draws itself in once it has loaded, and ends uncovered; the
    // seal lands and stays.
    const drawIn = live
      .getByRole('img', { name: 'QR code linking to the product passport' })
      .locator('..');
    // Every inset 0, however the browser writes it: "inset(0px)",
    // "inset(0px 0px 0%)". A part still covered ("37.5%") doesn't match.
    await expect
      .poll(cssOf(drawIn, 'clipPath'))
      .toMatch(/^(none|inset\(0(px|%)?( 0(px|%)?){0,3}\))$/);
    const seal = live.getByText('Published', { exact: true });
    await expect.poll(cssOf(seal, 'opacity')).toBe('1');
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
    // Each section rises in as it is scrolled to, and ends in place. Visible
    // ones only, as above; a see-through one still counts as visible.
    const sections = page.locator('[data-reveal]').filter({ visible: true });
    expect(await sections.count()).toBeGreaterThan(0);
    for (const section of await sections.all()) {
      await section.scrollIntoViewIfNeeded();
      await expect.poll(cssOf(section, 'opacity')).toBe('1');
    }

    // What the editor's other tabs added is on it too.
    for (const text of ['Global Recycled Standard', 'User manual']) {
      await expect(
        page.getByText(text, { exact: true }).filter({ visible: true }).first(),
      ).toBeVisible();
    }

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
    // Counted as a QR scan: the earlier visit was a direct one, so a count of
    // all scans would pass even if /q counted nothing.
    await expect(
      page.getByRole('img', { name: /^QR code 1 scan, / }),
    ).toBeVisible();
  });
});
