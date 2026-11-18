import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test from 'node:test';
import { createServer } from 'vite';

test('the authenticated workspace supplies the current session to role-sensitive child controls', async () => {
  const httpServer = createHttpServer();
  const server = await createServer({
    configFile: 'vite.config.ts',
    cacheDir: join(tmpdir(), `greenhill-admin-session-${process.pid}`),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: { server: httpServer } },
    appType: 'custom',
    plugins: [{
      name: 'session-probe-shell',
      enforce: 'pre',
      transform(_source, id) {
        if (!id.replaceAll('\\', '/').endsWith('/src/components/layout/AppShell.tsx')) return;
        // Probe the session at the real shell boundary, without mounting page content.
        return `import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';
          export function AppShell() {
            const user = useCurrentSessionUser();
            return <output data-session-id={user?.id ?? 'none'}>{user?.roles.join(',') ?? 'No session'}</output>;
          }`;
      },
    }],
  });
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  try {
    const { AdminApp } = await server.ssrLoadModule('/src/app/admin/AdminApp.tsx');
    const { roleProfiles } = await server.ssrLoadModule('/src/access/roleProfiles.ts');
    const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    Object.defineProperty(globalThis, 'window', { configurable: true, value: {
      location: { href: 'http://localhost/', origin: 'http://localhost', pathname: '/', search: '' },
      history: { state: null }, localStorage: storage, sessionStorage: storage,
    } });
    const markup = renderToStaticMarkup(createElement(AdminApp, {
      authenticatedAccess: roleProfiles['system-admin'],
      sessionUser: { id: '4', name: 'Angella', email: '', roles: ['System Administrator'] },
    }));
    assert.match(markup, /data-session-id="4"/);
    assert.match(markup, /System Administrator/);
    const signedOut = renderToStaticMarkup(createElement(AdminApp, {
      authenticatedAccess: roleProfiles['system-admin'], sessionUser: null,
    }));
    assert.match(signedOut, /data-session-id="none"/);
    assert.doesNotMatch(signedOut, /data-session-id="4"/);
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    await server.close();
    httpServer.removeAllListeners();
  }
});
