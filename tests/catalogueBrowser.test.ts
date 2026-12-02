import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { join } from 'node:path';
import { createElement, type ComponentType, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test, { after } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import type {
  CatalogueBrowser,
  CatalogueBrowserItem,
} from '../src/components/procurement/CatalogueBrowser.tsx';

type Props = ComponentProps<typeof CatalogueBrowser>;
let server: ViteDevServer | undefined;
const httpServer = createHttpServer();
async function render(patch: Partial<Props> = {}) {
  server ??= await createServer({
    configFile: 'vite.config.ts',
    cacheDir: join(tmpdir(), `greenhill-catalogue-browser-${process.pid}`),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: { server: httpServer } },
    appType: 'custom',
  });
  const module = await server.ssrLoadModule('/src/components/procurement/CatalogueBrowser.tsx');
  const noop = () => {};
  const items: CatalogueBrowserItem[] = [
    {
      id: 7,
      name: 'Shared pens',
      category: 'Office',
      categories: ['Office', 'Classroom'],
      type: 'Goods',
      code: 'ITM-0007',
      description: 'Original document context',
      unit: 'Box',
    },
  ];
  const props: Props = {
    allItems: items,
    items,
    category: 'All categories',
    query: '',
    type: 'Goods & services',
    quantities: new Map(),
    demand: new Map(),
    loading: false,
    error: '',
    busy: false,
    selectedCount: 0,
    onCategory: noop,
    onQuery: noop,
    onType: noop,
    onRequest: noop,
    onRetry: noop,
    onReview: noop,
    ...patch,
  };
  return renderToStaticMarkup(
    createElement(module.CatalogueBrowser as ComponentType<Props>, props),
  );
}
after(async () => {
  await server?.close();
  httpServer.removeAllListeners();
});

test('loaded items remain usable while later catalogue pages are loading', async () => {
  const html = await render({ loading: true });
  assert.match(html, /Shared pens/);
  assert.match(html, /Loading more items/);
  assert.doesNotMatch(html, /Loading approved items/);
});

test('list view shows a shared item once while both categories remain navigable', async () => {
  const html = await render();
  assert.match(html, /<table/);
  // DataTable repeats the cell text in its title attribute for the hover tooltip.
  // Count the rendered code element so tooltip metadata is not mistaken for a second item.
  assert.equal((html.match(/class="catalogue-browser-code"/g) ?? []).length, 1);
  assert.match(html, /Classroom \(1\)/);
  assert.match(html, /Office \(1\)/);
  assert.match(html, /aria-label="Categories for Shared pens"/);
  assert.match(html, /1 request · 90 days|0 requests · 90 days/);
  assert.match(html, /Not added/);
  assert.doesNotMatch(html, /aria-label="Delete Shared pens"/);
});

test('selected items and admin deletion controls survive the catalogue redesign', async () => {
  const html = await render({
    quantities: new Map([[7, 2]]),
    selectedCount: 2,
    onDelete: () => {},
    onRemove: () => {},
  });
  assert.match(html, /2 in requisition/);
  assert.match(html, /Add another Shared pens/);
  assert.match(html, /Review requisition \(2\)/);
  assert.match(html, /aria-label="Delete Shared pens"/);
  assert.match(html, /aria-label="Remove Shared pens from cart"/);
});
