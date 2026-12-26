import { expect, test } from '@playwright/test';
import { mockApi, setTheme } from './support/mockApi.ts';

for (const theme of ['light', 'dark'] as const) {
  test(`Requester cards and form feedback are consistent in ${theme} mode`, async ({ page }) => {
    await setTheme(page, theme);
    await mockApi(page, {
      roles: ['General User'],
      overrides: {
        '/api/requisition-lookups/requester/': {
          campus: 'Buwaate',
          department: 1,
          department_name: 'ICT',
          message: '',
        },
      },
    });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/');
    const tiles = page.locator('.requester-metrics > article');
    await expect(tiles).toHaveCount(4);
    await expect(page.getByRole('region', { name: 'Your requests' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Action needed' })).toBeVisible();
    await expect(page.locator('.requester-insights')).toHaveCount(0);
    await expect(tiles.first()).toBeVisible();
    const colors = await tiles.evaluateAll((nodes) =>
      nodes.map((node) => ({
        surface: getComputedStyle(node).backgroundColor,
        color: getComputedStyle(node).color,
        icon: getComputedStyle(node.querySelector('.dashboard-metric-card__icon')!).backgroundColor,
      })),
    );
    expect(colors.map((x) => x.surface)).toEqual([
      'rgb(51, 61, 139)', 'rgb(69, 191, 118)', 'rgb(229, 174, 8)', 'rgb(231, 93, 120)',
    ]); // exact original requester dashboard palette and order, both themes
    expect(colors.every(x => x.icon !== "rgba(0, 0, 0, 0)")).toBe(true);
    await page.screenshot({
      path: test.info().outputPath('requester-dashboard-desktop.png'),
      animations: 'disabled',
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: test.info().outputPath('requester-dashboard-mobile.png'),
      animations: 'disabled',
    });
    await page.goto('/requisitions/new');
    const title = page.getByLabel('Requisition title');
    await expect(title).toBeVisible();
    const date = page.getByLabel('When do you need this?');
    await expect(date).toBeEditable();
    const fixed = page.locator('.requisition-workflow input[readonly]').first();
    await expect(fixed).toBeVisible();
    await expect(fixed).not.toBeEditable();
    const fixedBackground = await fixed.evaluate(
      (control) => getComputedStyle(control).backgroundColor,
    );
    const editableBackground = await title.evaluate(
      (control) => getComputedStyle(control).backgroundColor,
    );
    expect(fixedBackground).not.toBe(editableBackground);
    const fixedText = await fixed.evaluate((control) => getComputedStyle(control).color);
    const editableText = await title.evaluate((control) => getComputedStyle(control).color);
    expect(fixedText).not.toBe(editableText);
    await date.evaluate((control: HTMLInputElement) => {
      const native = control.showPicker.bind(control);
      control.showPicker = () => {
        native();
        control.dataset.pickerOpened = 'true';
      };
    });
    // Click the text side, away from the native calendar indicator.
    await date.click({ position: { x: 12, y: 15 } });
    await expect(date).toHaveAttribute('data-picker-opened', 'true');
    await page.keyboard.press('Escape');
    await page.screenshot({
      path: test.info().outputPath('readonly-editable-fields.png'),
      animations: 'disabled',
    });
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(title).toHaveAttribute('aria-invalid', 'true');
    const errorId = (await title.getAttribute('aria-describedby'))
      ?.split(' ')
      .find((id) => id.endsWith('-error'));
    expect(errorId).toBeTruthy();
    const error = page.locator(`[id="${errorId}"]`);
    await expect(error).toHaveAttribute('role', 'alert');
    await expect(error).toBeVisible();
    await expect(error.locator('svg')).toHaveAttribute('aria-hidden', 'true');
    await error.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: test.info().outputPath('required-field-mobile.png'),
      animations: 'disabled',
    });
    await page.setViewportSize({ width: 1366, height: 768 });
    await error.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: test.info().outputPath('required-field-desktop.png'),
      animations: 'disabled',
    });
    await page.goto('/personal-settings');
    await expect(page).toHaveURL(/\/$/);
    await page.getByRole('button', { name: 'Open user profile' }).click();
    await expect(page.getByText('Contact your administrator to update account details.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'View profile' })).toHaveCount(0);
  });
}

test('Supplier opportunities has a visible page title and accessible error alert', async ({
  page,
}) => {
  await mockApi(page, { roles: ['Supplier'] });
  await page.route(
    (url) => url.pathname.endsWith('/api/suppliers/me/rfqs/'),
    (route) =>
      route.fulfill({
        status: 503,
        json: { detail: 'Opportunities are temporarily unavailable.' },
      }),
  );
  await page.goto('/opportunities-rfqs');
  await expect(page.getByRole('heading', { name: 'Opportunities & RFQs' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('alert')).toContainText('Opportunities are temporarily unavailable.');
  await page.screenshot({
    path: test.info().outputPath('supplier-opportunities.png'),
    animations: 'disabled',
  });
});

test('Denied deep link keeps the requestor notice and workspace inside short viewport', async ({
  page,
}) => {
  await mockApi(page, { roles: ['Reviewer'] });
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto('/budgets');
  await expect(
    page.getByText('This page is not available for your role.', { exact: true }),
  ).toBeVisible();
  const main = page.locator('main.workspace-main');
  await expect(main).toBeVisible();
  await expect
    .poll(async () => main.evaluate((el) => el.getBoundingClientRect().bottom - innerHeight))
    .toBeLessThanOrEqual(1);
  await page.screenshot({
    path: test.info().outputPath('denied-route.png'),
    animations: 'disabled',
  });
});
