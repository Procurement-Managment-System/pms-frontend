import { expect, test, type Page } from '@playwright/test';
import { roleProfiles } from '../src/access/roleProfiles.ts';
import { mockApi, setTheme } from './support/mockApi.ts';

test.describe.configure({ timeout: 60_000 });

async function checkRail(page: Page) {
  const geometry = await page.locator('#workspace-sidebar').evaluate((sidebar) => {
    const box = sidebar.getBoundingClientRect();
    const icons = [...sidebar.querySelectorAll('.sidebar-navigation .nav-item > svg')].map(
      (icon) => {
        const rect = icon.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      },
    );
    return { x: box.x, width: box.width, icons };
  });
  expect(geometry.width).toBe(72);
  expect(geometry.icons.length).toBeGreaterThan(0);
  for (const [index, icon] of geometry.icons.entries()) {
    expect(icon.width).toBe(20);
    expect(icon.height).toBe(20);
    expect(Math.abs(icon.x + icon.width / 2 - (geometry.x + geometry.width / 2))).toBeLessThan(1);
    if (index > 0) expect(icon.y - geometry.icons[index - 1].y).toBeGreaterThanOrEqual(44);
  }
}

for (const profile of Object.values(roleProfiles)) {
  test(`${profile.label}: shared sidebar and permission-aware navbar shortcut`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await setTheme(page, 'light');
    await mockApi(page, { roles: [profile.id === 'finance' ? 'Finance Officer' : profile.label] });
    await page.goto('/');
    const sidebar = page.locator('#workspace-sidebar');
    await expect(sidebar).toBeVisible();
    await page.waitForLoadState('networkidle');
    const headings = await page.locator('main h1').allTextContents();
    const address = page.url();
    const shortcut = page.getByRole('button', { name: 'Create new request', exact: true });
    await expect(shortcut).toHaveCount(profile.capabilities.includes('createRequisition') ? 1 : 0);
    await expect(page.locator('main').getByRole('button', { name: /^New request$/i })).toHaveCount(
      0,
    );
    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await expect(sidebar).toHaveAttribute('data-collapsed', 'true');
    await expect(sidebar).toHaveCSS('width', '72px');
    if (['general-user', 'system-admin', 'department-head'].includes(profile.id)) {
      await page.screenshot({
        path: test.info().outputPath('collapsed.png'),
        animations: 'disabled',
      });
    }
    await checkRail(page);
    expect(page.url()).toBe(address);
    expect(await page.locator('main h1').allTextContents()).toEqual(headings);
    // Open the page again (a refresh now asks to sign in again); the sidebar stays collapsed.
    await page.goto(address);
    await expect(sidebar).toHaveAttribute('data-collapsed', 'true');
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
    await expect(sidebar).toHaveCSS('width', '248px');
    if (['general-user', 'system-admin', 'department-head'].includes(profile.id)) {
      await page.screenshot({
        path: test.info().outputPath('expanded.png'),
        animations: 'disabled',
      });
    }
    await expect(page.locator('main h1')).toHaveText(headings);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

for (const role of ['General User', 'Department Head']) {
  test(`${role}: create shortcut keeps its form route and tooltip`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { roles: [role] });
    await page.goto('/');
    const shortcut = page.getByRole('button', { name: 'Create new request' });
    await shortcut.hover();
    await expect(page.getByRole('tooltip')).toHaveText('Create new request');
    await shortcut.click();
    await expect(
      page.getByRole('heading', { name: 'Create requisition', exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(
      role === 'Department Head' ? /\/department-head\/create-request$/ : /\/requisitions\/new$/,
    );
    await expect(shortcut).toHaveCount(1);
  });
}

for (const [role, theme] of [
  ['Store Manager', 'dark'],
  ['General User', 'light'],
  ['Department Head', 'light'],
] as const) {
  test(`${role}: sidebar links and account actions share the same size`, async ({ page }) => {
    await setTheme(page, theme);
    await mockApi(page, { roles: [role] });
    await page.goto('/');

    const navigation = page.getByRole('navigation', { name: 'Workspace navigation' });
    const overview = navigation.locator(':scope > .nav-item');
    await expect(overview).toBeVisible();
    await expect(overview).toHaveCSS('font-size', '13px');
    await expect(overview.locator(':scope > span')).toHaveCSS('font-size', '13px');

    const group = navigation.locator('.reference-nav-section').first();
    const toggle = group.locator('.nav-group-toggle');
    await expect(toggle.locator('span')).toHaveCSS('font-size', '12px');
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const link = group.locator('.nav-item').first();
    await expect(link).toBeVisible();
    await expect(link).toHaveCSS('font-size', '13px');
    await expect(link.locator(':scope > span')).toHaveCSS('font-size', '13px');

    const account = page.locator('.requester-sidebar-account');
    await account.locator('summary').click();
    await expect(account.getByRole('button', { name: /^(Dark|Light) mode$/ })).toHaveCSS(
      'font-size',
      '13px',
    );
    await expect(account.getByRole('button', { name: 'Log out' })).toHaveCSS('font-size', '13px');
    if (role === 'General User') {
      await expect(account.getByRole('button', { name: 'Personal settings' })).toHaveCSS(
        'font-size',
        '13px',
      );
    }
  });
}

for (const [role, searchLabel] of [
  ['Store Manager', 'Find a page'],
  ['General User', 'Search requests'],
] as const) {
  test(`${role}: dark search and appearance controls use the shared palette`, async ({ page }) => {
    await setTheme(page, 'dark');
    await mockApi(page, { roles: [role] });
    await page.goto('/');

    const topbar = page.locator('.topbar');
    const search = topbar.getByRole('searchbox', { name: searchLabel });
<<<<<<< HEAD
    const searchFrame = search.locator('xpath=..');
    const frameBackground = await searchFrame.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(frameBackground).not.toBe('rgba(0, 0, 0, 0)');
    await search.fill(role === 'Store Manager' ? 'drafts' : 'supplies');
    await expect(searchFrame).toHaveCSS('background-color', frameBackground);
=======
    const searchBackground = await search.evaluate((input) => {
      const swatch = document.createElement('span');
      swatch.style.backgroundColor = 'var(--table)';
      input.parentElement!.append(swatch);
      const colour = getComputedStyle(swatch).backgroundColor;
      swatch.remove();
      return colour;
    });
    await expect(search).toHaveCSS('background-color', searchBackground);
    await search.fill(role === 'Store Manager' ? 'drafts' : 'supplies');
    await expect(search).toHaveCSS('background-color', searchBackground);
>>>>>>> 132062c70c28d13fc1731cf6a3e2c29d88d10593
    if (role === 'Store Manager') {
      await topbar.getByRole('button', { name: /^(My )?Drafts$/i }).click();
      await expect(page.getByRole('heading', { name: 'My drafts' })).toBeVisible();
    } else {
      await topbar.getByRole('button', { name: 'Clear search', exact: true }).click();
      await expect(search).toHaveValue('');
    }

    await page.locator('.requester-sidebar-account > summary').click();
    const toggle = page.getByRole('button', { name: 'Light mode', exact: true });
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toHaveCSS('color', 'rgb(203, 194, 255)');
    await toggle.click();
    await expect(page.getByRole('button', { name: 'Dark mode', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });
}

test('sidebar highlights one whole row while the destination loads', async ({ page }) => {
  await setTheme(page, 'dark');
  await mockApi(page, { roles: ['Store Manager'] });
  let releaseDraftsResponse!: () => void;
  const draftsResponse = new Promise<void>((resolve) => {
    releaseDraftsResponse = resolve;
  });
  await page.route(
    (url) =>
      url.pathname.endsWith('/api/requisitions/my/') && url.searchParams.get('status') === 'DRAFT',
    async (route) => {
      await draftsResponse;
      await route.fulfill({ json: [] });
    },
  );
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: 'Workspace navigation' });
  const dashboard = navigation.getByRole('button', { name: 'Dashboard', exact: true });
  await expect(dashboard).toHaveAttribute('aria-current', 'page');
  await navigation.getByRole('button', { name: 'My requests', exact: true }).click();
  const drafts = navigation.getByRole('button', { name: 'My drafts', exact: true });
  const current = navigation.locator('[aria-current="page"]');
  try {
    await drafts.click();
    await expect(page.locator('.list-table-heading').getByText('Loading…')).toBeVisible();
    await expect(current).toHaveCount(1);
    await expect(drafts).toHaveAttribute('aria-current', 'page');
    await expect(dashboard).not.toHaveAttribute('aria-current', 'page');
    for (const row of [drafts, dashboard]) {
      await expect(row).toHaveCSS('transition-property', 'none');
    }
    for (const child of await drafts.locator(':scope > :is(span, svg)').all()) {
      await expect(child).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    }
  } finally {
    releaseDraftsResponse();
  }
  await expect(page.getByText('No saved drafts yet.')).toBeVisible();
  await expect(current).toHaveCount(1);
  await expect(drafts).toHaveAttribute('aria-current', 'page');
});

test('mobile drawer, desktop preference and dark icon rail stay usable', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await setTheme(page, 'dark');
  await mockApi(page, { roles: ['General User'] });
  await page.goto('/');
  const sidebar = page.locator('#workspace-sidebar');
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(sidebar).toHaveCSS('width', '72px');
  await checkRail(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(sidebar).toHaveAttribute('data-mobile-open', 'true');
  await expect(sidebar).toHaveAttribute('data-collapsed', 'false');
  await expect(sidebar).toHaveCSS('width', '248px');
  await page.screenshot({
    path: test.info().outputPath('mobile-drawer.png'),
    animations: 'disabled',
  });
  await expect(sidebar.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close sidebar' }).click();
  await expect(sidebar).toHaveAttribute('data-mobile-open', 'false');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.keyboard.press('Escape');
  await expect(sidebar).toHaveAttribute('data-mobile-open', 'false');
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(sidebar).toHaveAttribute('data-collapsed', 'true');
  await expect(sidebar).toHaveCSS('width', '72px');
  await page.locator('.requester-sidebar-account summary').click();
  await expect(sidebar.getByRole('button', { name: 'Light mode' })).toBeVisible();
  await expect(sidebar.getByRole('button', { name: 'Log out' })).toBeVisible();
});
