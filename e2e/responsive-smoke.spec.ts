import { expect, test } from '@playwright/test';
import { roleProfiles } from '../src/access/roleProfiles.ts';
import { pathForPage } from '../src/app/routes/pagePaths.ts';
import { auditorOverrides } from './support/auditorFixture.ts';
import { emptyDashboard } from '../src/data/admin-dashboard/emptyDashboard.ts';
import { mockApi, setTheme } from './support/mockApi.ts';

test('admin dashboard fits phones, tablets and short desktop windows', async ({ page }) => {
  await mockApi(page, {
    roles: [roleProfiles['system-admin'].label],
    overrides: {
      '/api/frontend/dashboard': {
        ...emptyDashboard,
        stats: { ...emptyDashboard.stats, configuredRoles: 12 },
        users: [{ id: 'fixture-user-1', initials: 'TU', name: 'Fictional Test Administrator With Long Name', role: 'System Administrator', email: 'long.test.account@example.test', status: 'Active', time: '', color: 'green' }],
      },
      '/api/configuration/workspace': {
        schools: [],
        changes: [],
        records: {},
        users: [],
        approval_levels: [],
        notification_events: [],
        audit: [],
        financial_year: { id: 1, name: '2026' },
        summary: { organisational_units: 3, allocation: '554077000', drafts: 0, pending_review: 1 },
      },
    },
  });
  await page.goto('/dashboard');
  const roleCount = page
    .locator('.dashboard-metric-card')
    .filter({ hasText: 'Configured roles' })
    .locator('strong');
  await expect(roleCount).toHaveText('12');
  await expect(page.locator('.dashboard-stats')).not.toContainText('Budget allocation');
  await expect(page.locator('.dashboard-stats')).not.toContainText('554,077,000');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  for (const [width, height, columns] of [
    [320, 568, 1],
    [390, 844, 1],
    [768, 1024, 2],
    [1024, 600, 4],
    [1276, 632, 4],
    [1366, 768, 4],
    [1440, 900, 4],
    [1920, 1080, 4],
  ]) {
    await page.setViewportSize({ width, height });
    const layout = await roleCount.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const lines = [...range.getClientRects()].filter((rect) => rect.width > 0);
      const card = element.closest('article')!.getBoundingClientRect();
      const cards = getComputedStyle(element.closest('.dashboard-stats')!);
      const activity = document
        .querySelector('.dashboard-slot--activity .card')!
        .getBoundingClientRect();
      const structure = document
        .querySelector('.dashboard-slot--modules .card')!
        .getBoundingClientRect();
      const topbar = document.querySelector('.topbar')!.getBoundingClientRect();
      const grid = document.querySelector('.system-admin-dashboard .dashboard-layout')!.getBoundingClientRect();
      const directory = document.querySelector('.dashboard-users-card')!.getBoundingClientRect();
      const userRow = document.querySelector('.dashboard-users-card .user-row');
      const avatar = userRow?.querySelector('.avatar');
      const avatarRect = avatar?.getBoundingClientRect();
      return {
        fits:
          lines.length > 0 &&
          lines.every(
            (rect) =>
              rect.left >= card.left &&
              rect.right <= card.right &&
              rect.top < lines[0].bottom &&
              rect.bottom > lines[0].top,
          ),
        columns: cards.gridTemplateColumns.split(' ').length,
        activityBottom: activity.bottom,
        chartAlignment: Math.abs(activity.top - structure.top),
        topbarHeight: topbar.height,
        directoryRatio: directory.width / grid.width,
        userRowFits: !userRow || userRow.scrollWidth <= userRow.clientWidth + 1,
        avatarFits: !!avatarRect && avatarRect.width === avatarRect.height && avatarRect.width >= 28 && getComputedStyle(avatar!).whiteSpace === 'nowrap',
      };
    });
    const viewport = `${width}×${height}`;
    expect.soft(layout.fits, `Role count fits at ${viewport}`).toBe(true);
    expect.soft(layout.columns, `Card columns at ${viewport}`).toBe(columns);
    expect.soft(layout.userRowFits, `User directory row fits at ${viewport}`).toBe(true);
    expect.soft(layout.avatarFits, `User directory avatar stays on one line at ${viewport}`).toBe(true);
    if (width <= 600) expect.soft(layout.directoryRatio, `User directory uses full mobile width at ${viewport}`).toBeGreaterThan(0.9);
    else if (width <= 900) expect.soft(layout.directoryRatio, `User directory is not compressed at ${viewport}`).toBeGreaterThan(0.42);
    if (width >= 1024) {
      expect.soft(layout.chartAlignment, `Chart alignment at ${viewport}`).toBeLessThan(1);
      expect.soft(layout.activityBottom, `Chart fits at ${viewport}`).toBeLessThanOrEqual(height);
    }
    if (width >= 1024 && height <= 800) {
      expect.soft(layout.topbarHeight, `Top bar fits at ${viewport}`).toBeLessThanOrEqual(70);
    }
    if (width === 1276) {
      const path = test.info().outputPath('short-desktop.png');
      await page.screenshot({ path, animations: 'disabled' });
      await test.info().attach('short-desktop', { path, contentType: 'image/png' });
    }
  }
});

const visualAudit = process.env.PMS_VISUAL_AUDIT === '1';
const viewports = visualAudit
  ? [
      { width: 390, height: 844 },
      { width: 1366, height: 768 },
    ]
  : [
      { width: 360, height: 780 },
      { width: 768, height: 1024 },
      { width: 1024, height: 600 },
      { width: 1280, height: 640 },
      { width: 1920, height: 1080 },
    ];

const reviewerPaths = [
  '/reviewer',
  '/reviewer/approvals',
  '/reviewer/purchase-requests',
  '/reviewer/technical-specifications',
  '/reviewer/reports',
  '/reviewer/help-support',
  '/reviewer/notifications',
  '/reviewer/item-categorization',
  '/reviewer/drafts',
  '/reviewer/my-requests',
  '/reviewer/create-request',
  '/reviewer/new-request',
];

const supplierProfile = {
  id: 1,
  status: 'ACTIVE',
  name: 'Supplier',
  email: '',
  contact_person: '',
  phone: '',
  address: '',
  registration_number: '',
  tax_id: '',
  city: '',
  country: '',
  postal_code: '',
  website: '',
  business_type: '',
};

test.describe('role route sweep', () => {
  test.skip(!process.env.RESPONSIVE_SMOKE, 'Run with RESPONSIVE_SMOKE=1');
  test.describe.configure({ timeout: 300_000 });
  for (const profile of Object.values(roleProfiles)) {
    const role = profile.id;
    const paths =
      role === 'reviewer'
        ? reviewerPaths
        : [
            ...new Set([
              '/',
              ...profile.pages.map((name) => {
                const path = pathForPage(name);
                if (!path) throw new Error(`No browser address for ${profile.label}: ${name}`);
                return path;
              }),
            ]),
          ];

    for (const viewport of viewports) {
      const { width } = viewport;
      test(`${profile.label} at ${width}px`, async ({ page }) => {
        await page.setViewportSize(viewport);
        if (visualAudit)
          await setTheme(page, process.env.PMS_AUDIT_DARK === '1' ? 'dark' : 'light');
        await mockApi(page, {
          roles: [profile.label],
          overrides: {
            ...(role === 'internal-auditor' ? auditorOverrides : {}),
            '/api/evaluations/board/my-invitations/': { invited_only: false, invitations: [] },
            '/api/suppliers/me/documents/': [],
            '/api/suppliers/me/rfqs/': [],
            '/api/suppliers/me/quotations/': [],
            '/api/suppliers/me/awards/': [],
            '/api/suppliers/me/purchase-orders/': [],
            '/api/suppliers/me/': supplierProfile,
          },
        });
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (message) => {
          if (message.type() === 'error' && message.text().startsWith('Screen failed to render:')) {
            errors.push(message.text());
          }
        });

        for (const path of paths) {
          await test.step(path, async () => {
            errors.length = 0;
            // A landing-page redirect can leave the next address already open.
            // Chromium reports navigation to that same address as a reload.
            await page.goto('about:blank');
            await page.goto(path);
            await expect(page.locator('#workspace-sidebar')).toBeAttached();
            await page.waitForLoadState('networkidle');
            expect.soft(errors, `Uncaught browser error on ${path}`).toEqual([]);
            expect
              .soft(
                await page.getByText(/Something went wrong while showing this page/).count(),
                `Page error on ${path}`,
              )
              .toBe(0);
            const layout = await page.evaluate(() => ({
              pageWidth: document.documentElement.scrollWidth,
              viewportWidth: window.innerWidth,
            }));
            expect
              .soft(layout.pageWidth, `Horizontal overflow on ${path}`)
              .toBeLessThanOrEqual(layout.viewportWidth + 1);
            const topbarOverflow = await page
              .locator('.topbar')
              .evaluate((topbar) => topbar.scrollWidth - topbar.clientWidth);
            expect.soft(topbarOverflow, `Toolbar clips on ${path}`).toBeLessThanOrEqual(1);
            const mainOverflow = await page
              .locator('main')
              .first()
              .evaluate((main) => main.scrollWidth - main.clientWidth);
            expect.soft(mainOverflow, `Workspace content clips on ${path}`).toBeLessThanOrEqual(1);
            if (visualAudit) {
              const geometry = await page
                .locator('main.workspace-main')
                .first()
                .evaluate((main) => {
                  const rect = main.getBoundingClientRect();
                  const bar = document.querySelector('.topbar')!.getBoundingClientRect();
                  return {
                    rootOverflow: document.documentElement.scrollHeight - innerHeight,
                    bottomOverflow: rect.bottom - innerHeight,
                    topGap: rect.top - bar.bottom,
                    scrollHeight: main.scrollHeight,
                    clientHeight: main.clientHeight,
                    headings: [...main.querySelectorAll('h1')].map((h) => h.textContent?.trim()),
                    pad: getComputedStyle(main).paddingInlineStart,
                  };
                });
              const name = path.replace(/[^a-z0-9]+/gi, '-') || 'home';
              await page.screenshot({
                path: test.info().outputPath(`${name}.png`),
                animations: 'disabled',
              });
              console.log('PMS_AUDIT ' + JSON.stringify({ role, path, width, ...geometry }));
              expect
                .soft(geometry.rootOverflow, `Document overflow on ${path}`)
                .toBeLessThanOrEqual(1);
              expect
                .soft(geometry.bottomOverflow, `Content exceeds viewport on ${path}`)
                .toBeLessThanOrEqual(1);
              expect
                .soft(geometry.topGap, `Content overlaps header on ${path}`)
                .toBeGreaterThanOrEqual(-1);
            }
          });
        }
      });
    }
  }
});
