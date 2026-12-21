import { expect, test, type Page } from '@playwright/test';
import { freezeTime, mockApi, setTheme } from './support/mockApi.ts';

/**
 * Screenshot safety net for the UI refactor (Phase 3a).
 *
 * For every role: the landing screen at desktop, tablet and phone widths in light theme, desktop
 * in dark theme, and every page in the sidebar at desktop width. Each screen is checked for
 * script errors and sideways scrolling, and its screenshot is attached to the report (and saved
 * under test-results/screens/) so refactor PRs can be compared with dev before merging.
 */

const ROLES = [
  ['system-admin', 'System Administrator'],
  ['general-user', 'General User'],
  ['supplier', 'Supplier'],
  ['reviewer', 'Reviewer'],
  ['budget-holder', 'Budget Holder'],
  ['finance', 'Finance Officer'],
  ['procurement-officer', 'Procurement Officer'],
  ['cfo', 'CFO'],
  ['contract-officer', 'Contract Officer'],
  ['store-manager', 'Store Manager'],
] as const;

const WIDTHS = [
  ['desktop', 1440, 900],
  ['tablet', 1024, 768],
  ['phone', 390, 844],
] as const;

async function openAs(page: Page, role: string, theme: 'light' | 'dark' = 'light') {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await freezeTime(page);
  await setTheme(page, theme);
  await mockApi(page, { roles: [role] });
  await page.goto('/');
  // The signed-in app is showing: a heading is visible and neither the session check nor the
  // login form is (an empty page must not pass).
  await expect(page.getByRole('heading').first()).toBeVisible();
  await expect(page.getByText('Checking your PMS session...')).toHaveCount(0);
  await expect(page.getByLabel('Email address or username')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  return errors;
}

async function settle(page: Page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}

async function checkScreen(page: Page, errors: string[], label: string) {
  await settle(page);
  expect(errors, `${label}: no script errors`).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect.soft(overflow, `${label}: no sideways scrolling`).toBeLessThanOrEqual(1);
}

async function capture(page: Page, name: string) {
  const file = test.info().outputPath(`${name}.png`);
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
  await test.info().attach(name, { path: file, contentType: 'image/png' });
}

interface SidebarLink {
  name: string;
  /** Name of the fold-out group the link sits in, if any. */
  group: string | null;
}

const SKIP =
  /^(log ?out|sign out|dark mode|light mode|personal settings|collapse|expand|need help|help\s*&\s*support|contact)/i;

function visibleNames(scope: ReturnType<Page['locator']>) {
  return scope.locator('button:not([aria-expanded]), a').evaluateAll((elements) =>
    elements
      .filter((el) => (el as HTMLElement).offsetParent !== null)
      .map((el) =>
        (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim(),
      )
      .filter(Boolean),
  );
}

/**
 * Sidebar links, read from the page so the test follows whatever navigation a role really has.
 * Fold-out groups (buttons with aria-expanded) are opened one by one to find the links inside.
 */
async function sidebarLinks(page: Page): Promise<SidebarLink[]> {
  const nav = page.locator('aside').first();
  await expect(nav).toBeVisible();
  const found = new Map<string, SidebarLink>();
  const add = (names: string[], group: string | null) => {
    for (const name of names) {
      if (!SKIP.test(name) && name.length < 60 && !found.has(name))
        found.set(name, { name, group });
    }
  };

  const toggles = nav.locator('button[aria-expanded]');
  const groupNames = (await toggles.allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
  const groupPanels = await toggles.evaluateAll((els) =>
    els.map((el) => el.getAttribute('aria-controls')),
  );

  // Links outside any group first.
  const inGroups = new Set<string>();
  for (const [index, panel] of groupPanels.entries()) {
    if (!panel) continue;
    const toggle = toggles.nth(index);
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
    const names = await visibleNames(nav.locator(`[id="${panel}"]`));
    names.forEach((name) => inGroups.add(name));
    add(names, groupNames[index]);
  }
  add(
    (await visibleNames(nav)).filter((name) => !inGroups.has(name)),
    null,
  );
  return [...found.values()].sort((a, b) => Number(a.group !== null) - Number(b.group !== null));
}

async function openLink(page: Page, link: SidebarLink) {
  const nav = page.locator('aside').first();
  if (link.group) {
    const toggle = nav.locator('button[aria-expanded]').filter({ hasText: link.group }).first();
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
  }
  const target = nav
    .getByRole('button', { name: link.name, exact: true })
    .and(nav.locator('button:not([aria-expanded])'))
    .or(nav.getByRole('link', { name: link.name, exact: true }))
    .first();
  if (!(await target.isVisible())) return false;
  await target.click();
  return true;
}

for (const [id, roleName] of ROLES) {
  test.describe(`${id}`, () => {
    for (const [widthName, width, height] of WIDTHS) {
      test(`landing screen, ${widthName}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        const errors = await openAs(page, roleName);
        await checkScreen(page, errors, `${id} landing ${widthName}`);
        await expect(page.getByRole('heading', { level: 1, name: 'Good morning, Demo' })).toBeVisible();
        await capture(page, `${id}--landing--${widthName}-light`);
      });
    }

    test('landing screen, desktop, dark theme', async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const errors = await openAs(page, roleName, 'dark');
      await checkScreen(page, errors, `${id} landing dark`);
      await capture(page, `${id}--landing--desktop-dark`);
    });

    test('every sidebar page, desktop', async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: 1440, height: 900 });
      const errors = await openAs(page, roleName);
      const links = await sidebarLinks(page);
      test.setTimeout(Math.max(120_000, links.length * 15_000));
      expect(links.length, 'the sidebar has navigation links').toBeGreaterThan(0);
      for (const [index, link] of links.entries()) {
        if (!(await openLink(page, link))) continue;
        await checkScreen(page, errors, `${id} ${link.name}`);
        const slug = link.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        await capture(page, `${id}--${String(index).padStart(2, '0')}-${slug}`);
        const help = page.getByRole('dialog', { name: 'Report an issue' });
        if (await help.isVisible()) {
          if (id === 'store-manager') await expect(help.getByText(/online support requests are unavailable/i)).toBeVisible();
          await help.getByRole('button', { name: /^(Close|Cancel)$/ }).click();
          await expect(help).toHaveCount(0);
        }
      }
    });
  });
}
