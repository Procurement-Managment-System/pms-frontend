import { expect, test, type Page } from '@playwright/test';
import { freezeTime, mockApi, setTheme } from './support/mockApi.ts';

/**
 * Phase 3c-1: an unexpected backend answer no longer blanks the app. These send the exact
 * broken answers that used to turn the whole screen white (see PROGRESS.md, PR 3a findings).
 */

async function open(page: Page, roles: string[], overrides: Record<string, unknown>, path = '/') {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await freezeTime(page);
  await setTheme(page, 'light');
  await mockApi(page, { roles, overrides });
  await page.goto(path);
  await expect(page.getByText('Checking your PMS session...')).toHaveCount(0);
  return errors;
}

test('System Admin: a broken workspace answer shows a message, and the sidebar keeps working', async ({
  page,
}) => {
  await open(page, ['System Administrator'], { '/api/configuration/workspace': [] });
  const alert = page.getByRole('alert').filter({ hasText: 'couldn’t load' });
  await expect(alert).toBeVisible();
  await expect(page.locator('aside').first()).toBeVisible();

  // Another page from the sidebar still opens.
  await page.locator('aside').first().getByRole('button', { name: 'Reports & support', exact: true }).click();
  await page.locator('aside').first().getByRole('button', { name: 'Reports', exact: true }).click();
  await expect(page).toHaveURL(/\/reports$/);
});

test('System Admin → Organisations: a broken import answer is contained to the page', async ({
  page,
}) => {
  const errors = await open(
    page,
    ['System Administrator'],
    { '/api/configuration/organisation-import': [] },
    '/organisations',
  );
  // The Organisations address now opens the campuses and schools workspace. The broken answer must not blank
  // it: the page, its directory and the sidebar stay usable, with no browser errors.
  await expect(page.getByRole('heading', { level: 2, name: 'Schools' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'School directory' })).toBeVisible();
  await expect(page.locator('aside').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('Finance: a broken budget dashboard answer shows a message instead of a white screen', async ({
  page,
}) => {
  await open(page, ['Finance Officer'], { '/api/finance/budget-dashboard': [] });
  await expect(
    page.getByRole('alert').filter({ hasText: /couldn’t load|went wrong/ }),
  ).toBeVisible();
});

test('Reviewer: a broken review queue shows an error instead of a white screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await freezeTime(page);
  await setTheme(page, 'light');
  await mockApi(page, { roles: ['Reviewer'] });
  await page.route(/\/api\/requisitions\/catalogue-workflow\/(\?.*)?$/, (route) =>
    route.fulfill({ status: 503, json: { detail: 'Review queue unavailable.' } }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'Approvals', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({hasText:'Review queue unavailable.'}),
  ).toContainText('Review queue unavailable.');
  await expect(page.getByRole('region',{name:'Review queue'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Retry'})).toBeVisible();
});

test('Supplier invitation: a broken answer shows a message instead of a white screen', async ({
  page,
}) => {
  const errors = await open(
    page,
    [],
    { '/api/requisitions/supplier-invitations': [] },
    '/?supplierInvitation=abc123',
  );
  await expect(
    page.getByRole('alert').filter({ hasText: /couldn’t load|went wrong/ }),
  ).toBeVisible();
  expect(errors, 'malformed invitation data does not crash the page').toEqual([]);
});

test('Supplier Company Profile: an unexpected profile response shows an error state', async ({
  page,
}) => {
  const errors = await open(page, ['Supplier'], { '/api/suppliers/me/': [] });
  const supplierNav = page.locator('aside').first();
  await supplierNav.getByRole('button', { name: 'Company & orders', exact: true }).click();
  await supplierNav.getByRole('button', { name: 'Company Profile', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'unexpected format' })).toBeVisible();
  await expect(page.locator('aside').first()).toBeVisible();
  expect(errors, 'malformed supplier profile data does not crash the page').toEqual([]);
});

test('"Try again" re-renders the page', async ({ page }) => {
  await open(page, ['System Administrator'], { '/api/configuration/workspace': [] });
  await page.getByRole('button', { name: 'Try again' }).click();
  // Still broken data, so the message comes back rather than a white screen.
  await expect(page.getByRole('alert').filter({ hasText: 'couldn’t load' })).toBeVisible();
});
