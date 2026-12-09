import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('every permitted page of all eleven roles uses the shared sidebar and top bar', async () => {
  const http = createHttpServer();
  const vite = await createServer({
    configFile: 'vite.config.ts',
    cacheDir: join(tmpdir(), `greenhill-shared-navigation-${process.pid}`),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: { server: http } },
    appType: 'custom',
  });
  try {
    const { AppShell } = await vite.ssrLoadModule('/src/components/layout/AppShell.tsx');
    const { AccessProvider } = await vite.ssrLoadModule('/src/access/AccessContext.tsx');
    const { roleProfiles, usesNonApproverLayout } = await vite.ssrLoadModule(
      '/src/access/roleProfiles.ts',
    );
    const { navigationForAccess, requestNavigationForAccess } = await vite.ssrLoadModule(
      '/src/config/navigation.ts',
    );
    const { CatalogueCartProvider } = await vite.ssrLoadModule(
      '/src/components/procurement/CatalogueCart.tsx',
    );
    let count = 0;
    for (const profile of Object.values(roleProfiles) as {
      id: string;
      pages: string[];
      capabilities: string[];
    }[]) {
      for (const page of profile.pages) {
        const noop = () => {};
        const html = renderToStaticMarkup(
          createElement(
            AccessProvider,
            { value: { profile, isDevelopmentPreview: false } },
            createElement(
              CatalogueCartProvider,
              { owner: 'shell-check' },
              createElement(
                AppShell,
                {
                  dark: false,
                  sidebar: {
                    page,
                    dark: false,
                    sidebar: false,
                    navigate: noop,
                    setSidebar: noop,
                    toggleTheme: noop,
                    items: navigationForAccess(profile.pages),
                    requestItems: requestNavigationForAccess(profile.pages),
                    showDashboard: profile.pages.includes('Dashboard'),
                    showCreateRequisition: profile.capabilities.includes('createRequisition'),
                    onCreateRequisition: noop,
                    onNeedHelp: noop,
                  },
                  header: {
                    data: null,
                    navigate: noop,
                    openSidebar: noop,
                    onOpenRequest: noop,
                    onOpenApprovalRequest: noop,
                    onOpenDelivery: noop,
                    onOpenConfigurationChange: noop,
                    action: createElement('button', null, 'Role action'),
                  },
                },
                createElement('main', null, page),
              ),
            ),
          ),
        );
        const label = `${profile.id}: ${page}`;
        assert.match(html, /reference-sidebar-shell reference-topbar-shell/, label);
        const header = html.match(/<header[\s\S]*?<\/header>/)?.[0];
        assert.ok(header, label);
        assert.match(header, /topbar reference-topbar/, label);
        if (profile.pages.includes('Notifications'))
          assert.match(header, /aria-label="Notifications"/, label);
        else assert.doesNotMatch(header, /aria-label="Notifications"/, label);
        const profileButton = header.match(/<button[^>]*class="profile"[^>]*>/)?.[0];
        assert.ok(profileButton, label);
        assert.doesNotMatch(profileButton, /\bhidden/, label);
        if (profile.id === 'general-user' && page === 'Dashboard')
          assert.match(header, /id="requester-header-search"/, label);
        else assert.match(header, /Find a page/, label);
        if (
          usesNonApproverLayout(profile) &&
          !(profile.id === 'system-admin' && page === 'Dashboard')
        )
          assert.match(header, /Role action/, label);
        count++;
      }
    }
    assert.ok(count > 100, `Checked ${count} page/role combinations`);
  } finally {
    await vite.close();
    http.removeAllListeners();
  }
});
