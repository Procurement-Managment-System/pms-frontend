import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { join } from 'node:path';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test, { after } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import type { PurchaseOrderDialog, PurchaseOrderRecord } from '../src/components/budget-holder/PurchaseOrderActionDialogs.tsx';

interface Props { order: PurchaseOrderRecord | null; dialog: PurchaseOrderDialog; onClose: () => void; }

let viteServer: ViteDevServer | undefined;
let rendererHttpServer: ReturnType<typeof createHttpServer> | undefined;
let actionDialogs: ComponentType<Props> | undefined;

async function getActionDialogs() {
  if (!viteServer) {
    rendererHttpServer = createHttpServer();
    viteServer = await createServer({
      configFile: 'vite.config.ts',
      cacheDir: join(tmpdir(), `greenhill-pms-po-dialog-vite-cache-${process.pid}`),
      optimizeDeps: { noDiscovery: true, include: [] },
      server: { middlewareMode: true, hmr: false, ws: { server: rendererHttpServer } },
      appType: 'custom',
    });
  }
  if (!actionDialogs) {
    const module = await viteServer.ssrLoadModule('/src/components/budget-holder/PurchaseOrderActionDialogs.tsx');
    actionDialogs = module.PurchaseOrderActionDialogs as ComponentType<Props>;
  }
  return actionDialogs;
}

after(async () => {
  if (viteServer) await viteServer.close();
  rendererHttpServer?.removeAllListeners();
});

const order: PurchaseOrderRecord = {
  id: 'PO-1042', supplier: 'Example supplier', department: 'IT', status: 'In Transit',
  amount: 12500, issued: 'Mar 11, 2026', due: 'Mar 18, 2026', request: 'PR-1042',
  costCentre: 'IT-GPS-2026', available: 38500, attachments: 2,
};

test('View Order dialog presents available details and does not enable an unsupported reminder', async () => {
  const Dialogs = await getActionDialogs();
  const markup = renderToStaticMarkup(createElement(Dialogs, { order, dialog: 'view', onClose: () => {} }));

  assert.match(markup, /role="dialog"/);
  assert.match(markup, /Purchase Order Information/);
  assert.match(markup, /PO-1042/);
  assert.match(markup, /Linked Requisition/);
  assert.match(markup, /Order Items/);
  assert.match(markup, /Preview only. This is not a saved purchase order/);
  assert.doesNotMatch(markup, /backend|Django|endpoint/);
  assert.match(markup, /disabled[^>]*>Send Reminder/);
  assert.match(markup, />Close<\/button>/);
});

test('Message dialog provides the requested fields and prevents sending without a backend integration', async () => {
  const Dialogs = await getActionDialogs();
  const markup = renderToStaticMarkup(createElement(Dialogs, { order, dialog: 'message', onClose: () => {} }));

  assert.match(markup, /Procurement Officer/);
  assert.match(markup, /name="subject"|Subject/);
  assert.match(markup, /Write your message to the Procurement Officer/);
  assert.match(markup, /disabled[^>]*>Send Message/);
  assert.match(markup, />Cancel<\/button>/);
});

test('action dialog stays closed when no order action is selected', async () => {
  const Dialogs = await getActionDialogs();
  const markup = renderToStaticMarkup(createElement(Dialogs, { order, dialog: null, onClose: () => {} }));

  assert.equal(markup, '');
});
