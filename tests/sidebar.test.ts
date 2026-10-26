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
  executiveNavigation,
  navigation,
  requestNavigation,
  toggleNavigationGroup,
  type NavigationGroup,
  type NavigationItem,
} from '../src/config/navigation.ts';

interface SidebarProps {
  page: string;
  dark: boolean;
  sidebar: boolean;
  navigate: (page: string) => void;
  setSidebar: (open: boolean) => void;
  toggleTheme: () => void;
  items: NavigationItem[];
  executiveStyle?: boolean;
  profileName?: string;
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
      optimizeDeps: { disabled: true },
      server: { middlewareMode: true, hmr: false, ws: { server: rendererHttpServer } },
      appType: 'custom',
    });
  }

  if (!sidebarComponent) {
    const loadedModule = await viteServer.ssrLoadModule('/src/components/layout/Sidebar.tsx');
    assert.equal(typeof loadedModule.Sidebar, 'function');
    sidebarComponent = loadedModule.Sidebar as ComponentType<SidebarProps>;
  }

  return sidebarComponent;
}

async function renderSidebar(page: string, executiveStyle = false) {
  const Sidebar = await getSidebar();
  return renderToStaticMarkup(
    createElement(Sidebar, {
      page,
      dark: true,
      sidebar: false,
      navigate: () => {},
      setSidebar: () => {},
      toggleTheme: () => {},
      items: executiveStyle ? executiveNavigation : navigation,
      executiveStyle,
      profileName: 'Amina N.',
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

test('sidebar keeps both section headers visible and renders the active section expanded', async () => {
  const markup = await renderSidebar('Item Categorization');

  assert.match(markup, /aria-expanded="false"/);
  assert.match(markup, /aria-expanded="true"/);
  for (const item of requestNavigation) assert.match(markup, new RegExp(item.label));
  assert.match(markup, /ADMINISTRATION/);
  assert.match(markup, /REQUESTS/);
});

test('create requisition is nested under the Requests section', async () => {
  const markup = await renderSidebar('Requests');
  const requestsStart = markup.indexOf('id="requests-navigation"');
  const createIndex = markup.indexOf('Create Requisition');
  const requestsClose = markup.indexOf('</div>', createIndex);
  const adminIndex = markup.indexOf('id="administration-navigation"');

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
  const helpIndex = markup.indexOf('Need Help?');
  const adminGroupIndex = markup.indexOf('id="administration-navigation"');
  const dashboardIndex = markup.indexOf('Dashboard');
  const requestsGroupIndex = markup.indexOf('REQUESTS');

  assert.notEqual(sidebarIndex, -1);
  assert.match(markup, /overflow-hidden/);
  assert.doesNotMatch(markup, /overflow-y-auto|overflow-x-auto/);
  assert.ok(footerIndex < settingsIndex);
  assert.ok(settingsIndex < logoutIndex);
  assert.ok(logoutIndex < helpIndex);
  assert.ok(adminGroupIndex < dashboardIndex);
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

test('executive sidebar shows the requested navigation and preserves account controls', async () => {
  const markup = await renderSidebar('Executive Dashboard', true);
  const labels = [
    'Dashboard',
    'Spend trends',
    'Approval queue',
    'Budget utilization',
    'Supplier performance',
    'Procurement pipeline',
    'Alerts',
    'Export report',
    'Audit trail',
  ];
  const positions = labels.map((label) => markup.indexOf(`>${label}</span>`));

  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((first, second) => first - second));
  assert.match(markup, /Dark Mode/);
  assert.match(markup, /Personal settings/);
  assert.match(markup, /Log out/);
  assert.match(markup, /Workspace connected/);
  assert.match(markup, /EXECUTIVE/);
  assert.match(markup, /Amina N\./);
  assert.match(markup, /GreenHill PMS/);
  assert.match(markup, /Smarter Procurement/);
  assert.doesNotMatch(markup, /Need Help\?/);
});

test('standard sidebar uses the shared GreenHill brand identity', async () => {
  const markup = await renderSidebar('Dashboard');

  assert.match(markup, /brand-identity-logo/);
  assert.match(markup, /GreenHill PMS/);
  assert.match(markup, /Smarter Procurement/);
  const brandStyles = readFileSync(new URL('../src/components/brand/brandIdentity.css', import.meta.url), 'utf8');
  assert.match(brandStyles, /\.brand-identity \.brand-identity-logo[^}]*width:\s*34px/s);
});
