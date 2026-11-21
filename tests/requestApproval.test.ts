import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { join } from 'node:path';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test, { after } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';

interface ApprovalConfirmationProps {
  busy: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

let viteServer: ViteDevServer | undefined;
let rendererHttpServer: ReturnType<typeof createHttpServer> | undefined;
let confirmationComponent: ComponentType<ApprovalConfirmationProps> | undefined;

async function getConfirmation() {
  if (!viteServer) {
    rendererHttpServer = createHttpServer();
    viteServer = await createServer({
      configFile: 'vite.config.ts',
      cacheDir: join(tmpdir(), `greenhill-pms-approval-vite-cache-${process.pid}`),
      optimizeDeps: { noDiscovery: true, include: [] },
      server: { middlewareMode: true, hmr: false, ws: { server: rendererHttpServer } },
      appType: 'custom',
    });
  }
  if (!confirmationComponent) {
    const loadedModule = await viteServer.ssrLoadModule('/src/components/Requests/ApprovalConfirmation.tsx');
    confirmationComponent = loadedModule.ApprovalConfirmation as ComponentType<ApprovalConfirmationProps>;
  }
  return confirmationComponent;
}

after(async () => {
  if (viteServer) await viteServer.close();
  rendererHttpServer?.removeAllListeners();
});

test('approval action asks for confirmation before completing the workflow decision', async () => {
  const ApprovalConfirmation = await getConfirmation();
  const markup = renderToStaticMarkup(createElement(ApprovalConfirmation, {
    busy: false,
    onConfirm: () => {},
    onCancel: () => {},
  }));

  assert.match(markup, /role="alertdialog"/);
  assert.match(markup, />Approve Requisition</);
  assert.match(markup, /Confirm the approval of this requisition/);
  assert.match(markup, />Cancel<\/button>/);
  assert.match(markup, /<\/svg>Approve<\/button>/);
});

test('approval confirmation disables both decisions while the API request is saving', async () => {
  const ApprovalConfirmation = await getConfirmation();
  const markup = renderToStaticMarkup(createElement(ApprovalConfirmation, {
    busy: true,
    onConfirm: () => {},
    onCancel: () => {},
  }));

  assert.match(markup, /aria-label="Close approval confirmation" disabled=""/);
  assert.match(markup, /<button[^>]*disabled=""[^>]*>Cancel<\/button>/);
  assert.match(markup, /<button[^>]*disabled=""[^>]*><svg[^]*?<\/svg>Approving…<\/button>/);
  assert.match(markup, />Approving…<\/button>/);
});

test('approval confirmation displays API errors in the dialog', async () => {
  const ApprovalConfirmation = await getConfirmation();
  const markup = renderToStaticMarkup(createElement(ApprovalConfirmation, {
    busy: false,
    error: 'You are not authorized to approve this request.',
    onConfirm: () => {},
    onCancel: () => {},
  }));

  assert.match(markup, /role="alert"/);
  assert.match(markup, /not authorized to approve this request/);
});
