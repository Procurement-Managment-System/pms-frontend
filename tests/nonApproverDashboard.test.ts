import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test, { after } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import { roleProfiles, type PreviewRoleId } from '../src/access/roleProfiles.ts';

let vite: ViteDevServer | undefined;
const http = createHttpServer();
async function load(path: string) {
  vite ??= await createServer({
    configFile: 'vite.config.ts',
    cacheDir: join(tmpdir(), `greenhill-shared-dashboard-${process.pid}`),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: { server: http } },
    appType: 'custom',
  });
  return vite.ssrLoadModule(path);
}
after(async () => {
  await vite?.close();
  http.removeAllListeners();
});

async function renderDashboard(role: PreviewRoleId) {
  const { NonApproverDashboardPage } = await load('/src/pages/NonApproverDashboardPage.tsx');
  const { AccessProvider } = await load('/src/access/AccessContext.tsx');
  const { ConfigurationProvider } = await load(
    '/src/components/system-admin/ConfigurationWorkspace.tsx',
  );
  const { emptyDashboard } = await load('/src/data/admin-dashboard/emptyDashboard.ts');
  return renderToStaticMarkup(
    createElement(
      AccessProvider,
      {
        value: { profile: roleProfiles[role], isDevelopmentPreview: true },
      },
      createElement(
        ConfigurationProvider,
        { enabled: role === 'system-admin' },
        createElement(NonApproverDashboardPage, {
          data: emptyDashboard,
          days: 30,
          onPeriodChange() {},
          onRangeChange() {},
          navigate() {},
          onWorkspaceChange() {},
        }),
      ),
    ),
  );
}

test('admin pilot keeps its shared slots and supplier uses the refined dashboard frame', async () => {
  for (const role of ['system-admin', 'supplier'] as const) {
    const html = await renderDashboard(role);
    const panels = [...html.matchAll(/class="dashboard-slot dashboard-slot--([^"]+)"/g)].map(
      (match) => match[1],
    );
    if (role === 'supplier') {
      assert.match(html, /class="gh-design gh-dashboard-frame supplier-dashboard supplier-dashboard-refined"/);
      assert.equal(
        [...html.matchAll(/class="dashboard-metric-card dashboard-metric-card--/g)].length,
        4,
      );
      assert.match(html, /Open opportunities/);
      assert.match(html, /Quotations trend/);
      assert.match(html, /Orders by status/);
      assert.doesNotMatch(html, /dashboard-slot--/);
    } else {
      assert.deepEqual(
        panels,
        ['statistics', 'activity', 'modules', 'users', 'recent', 'accounts'],
        role,
      );
      assert.match(html, /class="gh-design gh-dashboard-frame admin-dashboard-pilot"/);
      assert.equal(
        [...html.matchAll(/class="dashboard-metric-card dashboard-metric-card--/g)].length,
        4,
      );
      assert.equal([...html.matchAll(/<h1\b/g)].length, 1);
      assert.doesNotMatch(html, /MY WORKSPACE/);
      assert.doesNotMatch(html, /dashboard-slot--calendar|One owner for identity|See All/);
      assert.match(html, /non-approver-dashboard/);
    }
    assert.doesNotMatch(html, /Apply requester filters|requester-filter-actions/);
    assert.doesNotMatch(html, /Configuration workspace|Decisions to resolve/);
    if (role === 'system-admin') {
      assert.match(html, /Organisation structure/);
      assert.match(html, /User directory/);
    }
  }
});

test('requesters see a focused, searchable requisition dashboard', async () => {
  const html = await renderDashboard('general-user');
  assert.match(html, /class="requester-dashboard"/);
  assert.doesNotMatch(html, /requester-create-button/);
  assert.match(html, /Your requests/);
  assert.match(html, /Search your requests/);
  assert.doesNotMatch(html, /Filter by status|Filter from date|Filter to date/);
  assert.match(html, /Needs your attention/);
  assert.match(html, /Action needed/);
  assert.doesNotMatch(html, /Requests over time|Most requested items|Requests by category|requester-insights/);
  assert.equal(
    [...html.matchAll(/class="dashboard-metric-card dashboard-metric-card--/g)].length,
    4,
  );
  assert.doesNotMatch(html, /Average Time|Rejected requests|Emergency requests/);
});

test('procurement officers render the dedicated role dashboard', async () => {
  const html = await renderDashboard('procurement-officer');
  assert.match(html, /role-dashboard procurement-officer-dashboard/);
  for (const label of [
    'Approved Requisitions',
    'Purchase Orders',
    'Ready to Source',
    'Active Suppliers',
    'Approved Value Ordered',
    'Approved Requisitions · Next Steps',
    'My Tasks',
  ]) {
    assert.ok(html.includes(label), label);
  }
  assert.doesNotMatch(html, /dashboard-slot dashboard-slot--/);
});

test('shared statistics reject a different card count instead of silently changing the layout', async () => {
  const { DashboardStats } = await load('/src/components/admin-dashboard/DashboardStats.tsx');
  assert.throws(
    () => renderToStaticMarkup(createElement(DashboardStats, { cards: [] })),
    /exactly four/,
  );
});

test('dashboard data source always uses live APIs', async () => {
  const { dashboardDataSource } = await load('/src/api/admin-dashboard/dataSource.ts');
  const { dashboardApi } = await load('/src/api/admin-dashboard/dashboard.ts');
  assert.equal(dashboardDataSource, dashboardApi);
});

test('the shared calendar shows complete weeks with neighbouring dates in the correct order', async () => {
  const { Calendar } = await load('/src/components/admin-dashboard/Calendar.tsx');
  const html = renderToStaticMarkup(createElement(Calendar));
  const grid = html.slice(html.indexOf('class="calendar-grid"'));
  const cells = [...grid.matchAll(/<(span|button)\b[^>]*>([\s\S]*?)<\/\1>/g)].slice(7);
  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Kampala' }));
  const firstWeekday = new Date(today.getFullYear(), today.getMonth(), 1).getDay();
  const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  assert.equal(cells.length % 7, 0);
  assert.equal(
    cells.findIndex((cell) => cell[1] === 'button'),
    firstWeekday,
  );
  assert.equal(cells[firstWeekday][2].trim(), '1');
  assert.equal(cells[firstWeekday + days - 1][2].trim(), String(days));
  assert.equal(cells.filter((cell) => cell[1] === 'button').length, days);
});

test('activity charts keep six reference dots and labels without showing every intermediate dot', async () => {
  const { ActivityChart } = await load('/src/components/admin-dashboard/ActivityChart.tsx');
  for (const activityPoints of [[], [{ date: '2026-10-10', label: '10 Oct', value: 4 }]]) {
    const html = renderToStaticMarkup(
      createElement(ActivityChart, {
        from: '2026-10-08',
        to: '2026-11-06',
        activity: { total: 4, changePercent: null, records: [], points: activityPoints },
      }),
    );
    const circles = [...html.matchAll(/<circle\b[^>]*>/g)].map((match) => match[0]);
    assert.equal(circles.length, 30);
    assert.equal(circles.filter((circle) => circle.includes('fill="var(--color-brand-blue-100)"')).length, 6);
    assert.equal(circles.filter((circle) => circle.includes('fill="transparent"')).length, 24);
    assert.equal([...html.matchAll(/class="dashboard-month-label"/g)].length, 6);
    assert.match(circles[2]!, /10 Oct: 4 recorded actions|10 Oct: 0 recorded actions/);
    assert.match(circles[2]!, /fill="transparent"/);
  }
});

test('the shared shell ignores role-specific presentation flags for non-approvers and preserves their links', async () => {
  const { AppShell: BaseAppShell } = await load('/src/components/layout/AppShell.tsx');
  const { CatalogueCartProvider } = await load('/src/components/procurement/CatalogueCart.tsx');
  const AppShell = (props: Record<string, unknown>) =>
    createElement(
      CatalogueCartProvider,
      { owner: 'shell-fixture' },
      createElement(BaseAppShell, props),
    );
  const { AccessProvider } = await load('/src/access/AccessContext.tsx');
  const { navigationForAccess, requestNavigationForAccess } = await load(
    '/src/config/navigation.ts',
  );
  const { emptyDashboard } = await load('/src/data/admin-dashboard/emptyDashboard.ts');
  let reference: string | undefined;
  for (const role of ['system-admin', 'general-user', 'supplier'] as const) {
    const profile = roleProfiles[role];
    const items = navigationForAccess(profile.pages);
    const html = renderToStaticMarkup(
      createElement(
        AccessProvider,
        {
          value: { profile, isDevelopmentPreview: true },
        },
        createElement(
          AppShell,
          {
            dark: true,
            sidebar: {
              page: 'Dashboard',
              dark: true,
              sidebar: false,
              navigate() {},
              setSidebar() {},
              toggleTheme() {},
              items,
              requestItems: requestNavigationForAccess(profile.pages),
              showDashboard: true,
              primaryGroupLabel: role === 'system-admin' ? 'ADMINISTRATION' : 'MY WORKSPACE',
              executiveStyle: true,
              financeStyle: true,
              budgetHolderStyle: true,
              activeModuleStyle: true,
              showCreateRequisition: profile.capabilities.includes('createRequisition'),
              onCreateRequisition() {},
              onNeedHelp() {},
            },
            header: {
              data: emptyDashboard,
              navigate() {},
              openSidebar() {},
              onOpenRequest() {},
              onOpenApprovalRequest() {},
              onOpenDelivery() {},
            },
          },
          createElement('main', null, 'Dashboard'),
        ),
      ),
    );
    const classes = html.match(/<aside[^>]*class="([^"]+)"/)?.[1];
    assert.ok(classes, role);
    reference ??= classes;
    assert.equal(classes, reference, role);
    assert.ok(
      html.includes(
        role === 'system-admin'
          ? 'Organisation &amp; users'
          : role === 'supplier'
            ? 'Opportunities &amp; activity'
            : 'My requests',
      ),
      role,
    );
    assert.match(html, /non-approver-shell/);
    assert.doesNotMatch(
      html,
      /app-sidebar--executive|app-sidebar--finance|app-sidebar--budget-holder|app-sidebar--procurement/,
    );
    assert.equal([...html.matchAll(/<span>Dashboard<\/span>/g)].length, 1, role);
    for (const { label, displayLabel } of items) {
      if (role === 'system-admin' && label === 'Procurement configuration') {
        for (const child of [
          'Purchase rules',
          'Catalogue & categories',
          'Approval matrix',
          'Supplier performance',
        ])
          assert.ok(html.includes(child.replaceAll('&', '&amp;')), child);
      } else {
        assert.ok(html.includes((displayLabel || label).replaceAll('&', '&amp;')), label);
      }
    }
  }
});

test('procurement uses the shared grouped sidebar and preserves its request actions', async () => {
  const { AppShell: BaseAppShell } = await load('/src/components/layout/AppShell.tsx');
  const { CatalogueCartProvider } = await load('/src/components/procurement/CatalogueCart.tsx');
  const AppShell = (props: Record<string, unknown>) =>
    createElement(
      CatalogueCartProvider,
      { owner: 'shell-fixture' },
      createElement(BaseAppShell, props),
    );
  const { AccessProvider } = await load('/src/access/AccessContext.tsx');
  const { navigationForAccess, requestNavigationForAccess } = await load(
    '/src/config/navigation.ts',
  );
  const { emptyDashboard } = await load('/src/data/admin-dashboard/emptyDashboard.ts');
  const profile = roleProfiles['procurement-officer'];
  const renderSidebar = (page: string) =>
    renderToStaticMarkup(
      createElement(
        AccessProvider,
        { value: { profile, isDevelopmentPreview: true } },
        createElement(
          AppShell,
          {
            dark: false,
            sidebar: {
              page,
              dark: false,
              sidebar: false,
              navigate() {},
              setSidebar() {},
              toggleTheme() {},
              items: navigationForAccess(profile.pages),
              requestItems: requestNavigationForAccess(profile.pages),
              showDashboard: true,
              procurementStyle: true,
              showCreateRequisition: profile.capabilities.includes('createRequisition'),
              onCreateRequisition() {},
              onNeedHelp() {},
            },
            header: {
              data: emptyDashboard,
              navigate() {},
              openSidebar() {},
              onOpenRequest() {},
              onOpenApprovalRequest() {},
              onOpenDelivery() {},
            },
          },
          createElement('main'),
        ),
      ),
    );
  const dashboardHtml = renderSidebar('Dashboard');
  for (const label of [
    'Dashboard',
    'Work',
    'Suppliers',
    'Orders &amp; delivery',
    'Reports &amp; activity',
    'My requests',
  ]) {
    assert.ok(dashboardHtml.includes(label), label);
  }
  // Account actions live in the header profile menu, not the sidebar.
  assert.ok(!dashboardHtml.includes('requester-sidebar-account'));
  assert.ok(dashboardHtml.includes('shell-help'));
  const requestHtml = renderSidebar('Requests');
  for (const label of ['New request', 'My requests', 'My drafts', 'Item Categorization']) {
    assert.ok(requestHtml.includes(label), label);
  }
});
