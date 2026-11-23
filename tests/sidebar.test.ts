import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test, { after } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import {
  navigation,
  requestNavigation,
  toggleNavigationGroup,
  type NavigationGroup,
  type NavigationItem,
} from '../src/config/navigation.ts';

interface SidebarProps {
  role: string;
  page: string;
  dark: boolean;
  sidebar: boolean;
  navigate: (page: string) => void;
  setSidebar: (open: boolean) => void;
  toggleTheme: () => void;
  items: NavigationItem[];
  requestItems: NavigationItem[];
  showDashboard: boolean;
  onNeedHelp: () => void;
  showCreateRequisition: boolean;
  onCreateRequisition: () => void;
}

let viteServer: ViteDevServer | undefined;
let rendererHttpServer: ReturnType<typeof createHttpServer> | undefined;
let sidebarComponent: ComponentType<SidebarProps> | undefined;

async function getSidebar() {
  if (!viteServer) {
    rendererHttpServer = createHttpServer();
    viteServer = await createServer({
      configFile: 'vite.config.ts',
      cacheDir: join(tmpdir(), `greenhill-pms-sidebar-vite-cache-${process.pid}`),
      optimizeDeps: { noDiscovery: true, include: [] },
      server: { middlewareMode: true, hmr: false, ws: { server: rendererHttpServer } },
      appType: 'custom',
    });
  }

  if (!sidebarComponent) {
    const loadedModule = await viteServer.ssrLoadModule(
      '/src/components/layout/sidebar/Sidebar.tsx',
    );
    assert.equal(typeof loadedModule.Sidebar, 'function');
    sidebarComponent = loadedModule.Sidebar as ComponentType<SidebarProps>;
  }

  return sidebarComponent;
}

async function renderSidebar(page: string) {
  const Sidebar = await getSidebar();
  return renderToStaticMarkup(
    createElement(Sidebar, {
      role: 'system-admin',
      page,
      dark: true,
      sidebar: false,
      navigate: () => {},
      setSidebar: () => {},
      toggleTheme: () => {},
      items: navigation,
      requestItems: requestNavigation,
      showDashboard: true,
      onNeedHelp: () => {},
      showCreateRequisition: true,
      onCreateRequisition: () => {},
    }),
  );
}

after(async () => {
  if (viteServer) await viteServer.close();
  rendererHttpServer?.removeAllListeners();
});

test('sidebar groups open one at a time and can both be collapsed', () => {
  let openGroup: NavigationGroup | null = null;
  openGroup = toggleNavigationGroup(openGroup, 'administration');
  assert.equal(openGroup, 'administration');
  openGroup = toggleNavigationGroup(openGroup, 'requests');
  assert.equal(openGroup, 'requests');
  openGroup = toggleNavigationGroup(openGroup, 'requests');
  assert.equal(openGroup, null);
});

test('sidebar keeps category headers visible and renders the active section expanded', async () => {
  const markup = await renderSidebar('Item Categorization');

  assert.match(markup, /aria-expanded="false"/);
  assert.match(markup, /aria-expanded="true"/);
  for (const { label, displayLabel } of requestNavigation)
    assert.ok(
      markup.includes(
        displayLabel ||
          (label === 'Requests' ? 'My requests' : label === 'Drafts' ? 'My drafts' : label),
      ),
    );
  assert.match(markup, /ADMINISTRATION/);
  assert.match(markup, /My requests/);
});

test('new request is nested under the My requests category', async () => {
  const markup = await renderSidebar('Requests');
  const requestsStart = markup.indexOf('<span>My requests</span>');
  const createIndex = markup.indexOf('New request');
  const requestsClose = markup.indexOf('</div>', createIndex);
  const adminIndex = markup.indexOf('Organisation &amp; users');

  assert.ok(requestsStart >= 0);
  assert.ok(createIndex > requestsStart);
  assert.ok(requestsClose > createIndex);
  assert.ok(adminIndex < requestsStart);
});

test('sidebar reserves a non-scrolling footer below menu content', async () => {
  const markup = await renderSidebar('Dashboard');
  const sidebarIndex = markup.indexOf('grid-rows-[auto_minmax(0,1fr)_auto]');
  const footerIndex = markup.indexOf('class="sidebar-footer"');
  const settingsIndex = markup.indexOf('Personal settings');
  const logoutIndex = markup.indexOf('Log out');
  const helpIndex = markup.indexOf('Help &amp; support');
  const adminGroupIndex = markup.indexOf('Organisation &amp; users');
  const dashboardIndex = markup.indexOf('<span>Dashboard</span>');
  const requestsGroupIndex = markup.indexOf('<span>My requests</span>');

  assert.notEqual(sidebarIndex, -1);
  assert.match(markup, /overflow-hidden/);
  assert.doesNotMatch(markup, /overflow-y-auto|overflow-x-auto/);
  assert.ok(footerIndex < settingsIndex);
  assert.ok(settingsIndex < logoutIndex);
  assert.ok(logoutIndex < helpIndex);
  assert.ok(dashboardIndex >= 0 && dashboardIndex < adminGroupIndex);
  assert.ok(dashboardIndex < requestsGroupIndex);
});

test('sidebar footer places the help card in a separate row after the account controls', () => {
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const shellStyles = readFileSync(new URL('../src/styles/shell.css', import.meta.url), 'utf8');

  assert.match(styles, /\.sidebar-footer\s*\{[^}]*display:\s*grid/s);
  assert.match(styles, /\.sidebar-footer\s*\{[^}]*grid-template-rows:\s*auto auto/s);
  assert.match(styles, /\.shell-help\s*\{[^}]*position:\s*static/s);
  assert.match(styles, /\.shell-help\s*\{[^}]*w-auto/s);
  assert.match(styles, /\.shell-help\s*\{[^}]*margin:\s*0 8px/s);
  assert.doesNotMatch(shellStyles, /\.shell-help\s*\{[^}]*position:\s*absolute/s);
});
