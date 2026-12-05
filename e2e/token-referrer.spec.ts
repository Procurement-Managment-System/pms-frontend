import { expect, test } from '@playwright/test';

for (const [pageName, path] of [
  ['supplier registration', '/?supplierOnboarding=test-registration-token'],
  ['supplier invitation', '/?supplierInvitation=11111111-1111-4111-8111-111111111111'],
  ['external approval', '/external-approval/test-token'],
  ['committee evaluation', '/committee-evaluation/test-token'],
] as const) {
  test(`${pageName} omits the referrer from backend requests`, async ({ page }) => {
    await page.route((url) => url.pathname.startsWith('/backend/') || url.pathname.startsWith('/api/'),
      (route) => route.fulfill({ status: 404, json: { detail: 'Link not found in test.' } }));
    const outgoing = page.waitForRequest((request) => {
      const pathname = new URL(request.url()).pathname;
      return pathname.startsWith('/backend/') || pathname.startsWith('/api/');
    });
    await page.goto(path);
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
    // Chromium exposes an omitted referrer as either null or an empty header value.
    expect(await (await outgoing).headerValue('referer')).toBeFalsy();
  });
}
