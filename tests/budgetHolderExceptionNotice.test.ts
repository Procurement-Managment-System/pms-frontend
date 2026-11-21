import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { join } from 'node:path';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test, { after } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';

type NoticeProps = {
  workflow_route_is_exception?: boolean;
  exception_authorization_valid?: boolean;
  exception_reason?: string;
  exception_authorized_by?: number | null;
  exception_authorized_at?: string | null;
  exception_authorized_amount?: number | string | null;
};

let viteServer: ViteDevServer | undefined;
let rendererHttpServer: ReturnType<typeof createHttpServer> | undefined;
let noticeComponent: ComponentType<NoticeProps> | undefined;

async function getNotice() {
  if (!viteServer) {
    rendererHttpServer = createHttpServer();
    viteServer = await createServer({
      configFile: 'vite.config.ts',
      cacheDir: join(tmpdir(), `greenhill-pms-exception-notice-vite-cache-${process.pid}`),
      optimizeDeps: { noDiscovery: true, include: [] },
      server: { middlewareMode: true, hmr: false, ws: { server: rendererHttpServer } },
      appType: 'custom',
    });
  }
  if (!noticeComponent) {
    const loadedModule = await viteServer.ssrLoadModule('/src/components/Requests/ExceptionAuthorizationNotice.tsx');
    noticeComponent = loadedModule.ExceptionAuthorizationNotice as ComponentType<NoticeProps>;
  }
  return noticeComponent;
}

after(async () => {
  if (viteServer) await viteServer.close();
  rendererHttpServer?.removeAllListeners();
});

test('approved exception notice shows reason and authorization details', async () => {
  const Notice = await getNotice();
  const markup = renderToStaticMarkup(createElement(Notice, {
    workflow_route_is_exception: true,
    exception_authorization_valid: true,
    exception_reason: 'Urgent alternative sourcing is required.',
    exception_authorized_by: 17,
    exception_authorized_at: '2026-11-01T09:00:00Z',
    exception_authorized_amount: '125000',
  }));

  assert.match(markup, /Approved exception route/);
  assert.match(markup, /Urgent alternative sourcing is required\./);
  assert.match(markup, /Authorized amount:/);
  assert.match(markup, /Authorized by account:/);
  assert.match(markup, /2026/);
});

test('unverified exception notice warns the reviewer not to approve', async () => {
  const Notice = await getNotice();
  const markup = renderToStaticMarkup(createElement(Notice, {
    workflow_route_is_exception: true,
    exception_authorization_valid: false,
  }));

  assert.match(markup, /role="alert"/);
  assert.match(markup, /authorization could not be verified/);
  assert.match(markup, /Do not approve it/);
});

test('ordinary requests do not render an exception notice', async () => {
  const Notice = await getNotice();
  const markup = renderToStaticMarkup(createElement(Notice, {
    workflow_route_is_exception: false,
    exception_authorization_valid: true,
  }));

  assert.equal(markup, '');
});
