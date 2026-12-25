import { expect, test } from '@playwright/test';
import { mockApi, setTheme } from './support/mockApi.ts';
import { rec } from './support/requisitionFixture.ts';

for (const theme of ['light', 'dark'] as const) {
  test(`Requester status labels remain readable in ${theme} mode`, async ({ page }) => {
    await setTheme(page, theme);
    await mockApi(page, {
      roles: ['General User'],
      overrides: {
        '/api/requisitions/my/': [{ ...rec, status: 'RETURNED_FOR_REVISION' }],
      },
    });
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const status = page.locator('.requester-table .role-status-pill');
      await expect(status).toHaveText(/Returned for revision/i);
      await expect(status).toHaveCSS('white-space', 'normal');
      expect(await status.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
    }
  });
}
