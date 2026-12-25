import { expect, test } from '@playwright/test';
import { roleProfiles } from '../src/access/roleProfiles.ts';
import { mockApi, setTheme } from './support/mockApi.ts';

const roles = Object.values(roleProfiles).map((profile) => ({
  name: profile.id === 'finance' ? 'Finance Officer' : profile.label,
  paths:
    profile.id === 'reviewer'
      ? [
          '/',
          '/reviewer/approvals',
          '/reviewer/profile',
          '/reviewer/help-support',
          '/reviewer/my-requests',
        ]
      : profile.id === 'general-user'
        ? ['/', '/requisitions/new', '/item-categorization']
        : ['/'],
}));

for (const role of roles) {
  test(`${role.name}: primary workspace remains inside the viewport`, async ({ page }) => {
    await setTheme(page, 'light');
    await mockApi(page, { roles: [role.name] });
    for (const path of role.paths) {
      for (const [width, height] of [
        [360, 780],
        [390, 844],
        [768, 1024],
        [1024, 600],
        [1366, 768],
        [1920, 1080],
      ]) {
        await test.step(`${path} at ${width}×${height}`, async () => {
          await page.setViewportSize({ width, height });
          await page.goto(path, { waitUntil: 'domcontentloaded' });
          const main = page.locator('main.workspace-main').first();
          await expect(main).toBeVisible();
          await expect(page.locator('.topbar').first()).toBeVisible();
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
          const name = path.replace(/\W+/g, '-') || 'home';
          await page.screenshot({
            path: test.info().outputPath(`${name}-${width}.png`),
            animations: 'disabled',
          });
          const layout = await main.evaluate((el) => {
            const header = document.querySelector('.topbar')!;
            const bounds = el.getBoundingClientRect();
            const topbar = header.getBoundingClientRect();
            const style = getComputedStyle(el);
            return {
              bottom: bounds.bottom,
              height: bounds.height,
              top: bounds.top,
              headerBottom: topbar.bottom,
              viewport: innerHeight,
              rootOverflow: document.documentElement.scrollHeight - innerHeight,
              overflowY: style.overflowY,
            };
          });
          expect
            .soft(layout.top, 'Content begins below the header')
            .toBeGreaterThanOrEqual(layout.headerBottom - 1);
          expect
            .soft(layout.bottom, 'Content remains within the viewport')
            .toBeLessThanOrEqual(layout.viewport + 1);
          expect.soft(layout.height, 'Content has usable vertical space').toBeGreaterThan(0);
          const gutter = await main.evaluate((el) => getComputedStyle(el).paddingInlineStart);
          if (width === 390) expect.soft(gutter, 'Shared mobile gutter').toBe('16px');
          if (width === 1920) expect.soft(gutter, 'Shared desktop gutter').toBe('24px');

          expect
            .soft(layout.rootOverflow, 'No document-level vertical overflow')
            .toBeLessThanOrEqual(1);
          expect.soft(layout.overflowY, 'Main owns vertical scrolling').toMatch(/^(auto|scroll)$/);
          const scroll = await main.evaluate((el) => {
            const marker = document.createElement('div');
            marker.style.display = 'block';
            marker.style.height = '150vh';
            marker.style.flexShrink = '0';
            el.append(marker);
            el.scrollTop = el.scrollHeight;
            const bottom = marker.getBoundingClientRect().bottom;
            const visibleBottom = el.getBoundingClientRect().bottom;
            const scrollTop = el.scrollTop;
            marker.remove();
            el.scrollTop = 0;
            return { bottom, visibleBottom, scrollTop };
          });
          expect.soft(scroll.scrollTop, 'Long content scrolls inside main').toBeGreaterThan(0);
          expect
            .soft(scroll.bottom, 'Last content is reachable')
            .toBeLessThanOrEqual(scroll.visibleBottom + 1);
        });
      }
    }
  });
}
