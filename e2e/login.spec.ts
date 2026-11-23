import { expect, test } from '@playwright/test';

test('login page renders the sign-in form when there is no session', async ({ page }) => {
  await page.route('**/api/auth/session/', (route) =>
    route.fulfill({ json: { authenticated: false, user: null } }),
  );
  await page.goto('/');

  await expect(page.getByLabel('Email address or username')).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
});

test('an expired session returns a Finance user to sign-in with a message', async ({ page }) => {
  await page.route('**/api/auth/session/', (route) =>
    route.fulfill({ json: {
      authenticated: true,
      user: { id: 1, name: 'Finance user', email: '', roles: ['Finance'] },
    } }),
  );
  await page.route('**/api/finance/review/**', (route) =>
    route.fulfill({ status: 401, json: { detail: 'Authentication credentials were not provided.' } }),
  );

  await page.goto('/request-review');

  await expect(page.getByRole('alert')).toHaveText('Your session ended. Sign in again.');
  await expect(page.getByLabel('Email address or username')).toBeVisible();
});
