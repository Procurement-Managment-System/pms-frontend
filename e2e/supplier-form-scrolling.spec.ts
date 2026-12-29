import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const shortViewport = { width: 390, height: 480 };

test('supplier company profile edit keeps its actions reachable while scrolling', async ({ page }) => {
  await page.setViewportSize(shortViewport);
  await mockApi(page, { roles: ['Supplier'] });
  await page.goto('/company-profile');

  await page.getByRole('button', { name: /edit profile/i }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit Company Profile' });
  const actions = dialog.locator('.supplier-profile-modal-actions');
  await expect(dialog).toBeVisible();
  await expect.poll(() => dialog.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);

  await dialog.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect(actions).toBeInViewport();
  await expect(dialog.getByRole('button', { name: 'Save profile' })).toBeVisible();
});

test('supplier document upload form scrolls while keeping its actions visible', async ({ page }) => {
  await page.setViewportSize({ width: shortViewport.width, height: 240 });
  await mockApi(page, { roles: ['Supplier'] });
  await page.goto('/supporting-documents');

  await page.getByRole('button', { name: 'Upload Documents' }).click();
  const dialog = page.getByRole('dialog', { name: 'Upload Documents' });
  const body = dialog.locator('.supplier-document-popup-body');
  const actions = dialog.locator('footer');
  await expect(dialog).toBeVisible();
  await expect.poll(() => body.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);

  await body.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect(actions).toBeInViewport();
  await expect(dialog.getByRole('button', { name: 'Review Document' })).toBeVisible();
});
