import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test from 'node:test';
import { createServer } from 'vite';

test('Reviewer sidebar leaves account actions to the header', async () => {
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
      look: 'operations', role: 'reviewer', page: 'Overview', dark: false, sidebar: false, setSidebar: () => {},
      toggleTheme: () => {}, navigate: () => {}, items: [],
      profileName: 'User', profileRole: 'Reviewer',
      showCreateRequisition: false, onCreateRequisition: () => {}, onNeedHelp: () => {},
    })));
    assert.doesNotMatch(markup, /reference-account-identity|requester-sidebar-account/);
    assert.match(markup, /Help &amp; support/);
  } finally {
    await server.close();
    httpServer.removeAllListeners();
  }
});
