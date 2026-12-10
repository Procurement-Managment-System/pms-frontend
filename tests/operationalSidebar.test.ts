import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test from 'node:test';
import { createServer } from 'vite';

test('Reviewer sidebar uses the authenticated account without a saved profile', async () => {
  const httpServer = createHttpServer();
  const server = await createServer({
    configFile: 'vite.config.ts',
    cacheDir: join(tmpdir(), `greenhill-sidebar-test-${process.pid}`),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: { server: httpServer } },
    appType: 'custom',
  });
  try {
    const { Sidebar } = await server.ssrLoadModule('/src/components/layout/sidebar/Sidebar.tsx');
    const { CurrentSessionContext } = await server.ssrLoadModule('/src/access/CurrentSessionContext.ts');
    const markup = renderToStaticMarkup(createElement(CurrentSessionContext.Provider, {
      value: { id: '3', name: 'anitah', email: '', roles: ['Reviewer'] },
    }, createElement(Sidebar, {
      look: 'operations', role: 'department-head', page: 'Overview', dark: false, sidebar: false, setSidebar: () => {},
      toggleTheme: () => {}, navigate: () => {}, items: [],
      profileName: 'User', profileRole: 'Reviewer',
      showCreateRequisition: false, onCreateRequisition: () => {}, onNeedHelp: () => {},
    })));
    assert.match(markup, /<strong>anitah<\/strong>/);
    assert.match(markup, /reference-account-identity/);
    assert.match(markup, /<small>Reviewer<\/small>/);
    assert.doesNotMatch(markup, /<strong>User<\/strong>/);
  } finally {
    await server.close();
    httpServer.removeAllListeners();
  }
});
