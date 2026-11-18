import { expect, test } from '@playwright/test';

test('login page renders the sign-in form when there is no session', async ({ page }) => {
  await page.route('**/api/auth/session/', (route) =>
    route.fulfill({ json: { authenticated: false, user: null } }),
  );
  await page.goto('/');

  await expect(page.getByLabel('Email address or username')).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
});
