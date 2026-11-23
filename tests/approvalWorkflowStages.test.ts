import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { join } from 'node:path';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test, { after } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import type { RequisitionTracking } from '../src/api/requisitions/requisitions.ts';

let viteServer: ViteDevServer | undefined;
let rendererHttpServer: ReturnType<typeof createHttpServer> | undefined;
let workflowComponent: ComponentType<{ tracking: RequisitionTracking | null | undefined; loading: boolean }> | undefined;

async function getWorkflowComponent() {
  if (!viteServer) {
    rendererHttpServer = createHttpServer();
    viteServer = await createServer({
      configFile: 'vite.config.ts',
      cacheDir: join(tmpdir(), `greenhill-pms-workflow-vite-cache-${process.pid}`),
      optimizeDeps: { noDiscovery: true, include: [] },
      server: { middlewareMode: true, hmr: false, ws: { server: rendererHttpServer } },
      appType: 'custom',
    });
  }
  if (!workflowComponent) {
    const loadedModule = await viteServer.ssrLoadModule('/src/components/department-head/ApprovalWorkflowStages.tsx');
    workflowComponent = loadedModule.ApprovalWorkflowStages as typeof workflowComponent;
  }
  return workflowComponent!;
}

after(async () => {
  if (viteServer) await viteServer.close();
  rendererHttpServer?.removeAllListeners();
});

test('workflow panel renders the stages and approvers returned by tracking', async () => {
  const ApprovalWorkflowStages = await getWorkflowComponent();
  const tracking: RequisitionTracking = {
    id: 17,
    title: 'Equipment',
    status: 'SUBMITTED',
    status_display: 'Submitted',
    is_emergency: false,
    current_level: 2,
    current_level_name: 'Regional Procurement Review',
    workflow_route: 6,
    workflow_route_name: 'Standard equipment route',
    submitted_at: null,
    updated_at: '2026-11-01T09:00:00Z',
    needs_changes: false,
    latest_review: null,
    pending_approvers: [{ id: 4, name: 'Alex Reviewer' }],
    reviews: [],
  };
  const markup = renderToStaticMarkup(createElement(ApprovalWorkflowStages, { tracking, loading: false }));
  assert.match(markup, /Regional Procurement Review/);
  assert.match(markup, /Alex Reviewer/);
  assert.doesNotMatch(markup, /Finance|Procurement pending|Requester completed/);
});

test('workflow panel handles missing tracking data without fixed workflow stages', async () => {
  const ApprovalWorkflowStages = await getWorkflowComponent();
  const markup = renderToStaticMarkup(createElement(ApprovalWorkflowStages, { tracking: null, loading: false }));
  assert.match(markup, /Workflow details unavailable/);
  assert.doesNotMatch(markup, /Finance|Procurement/);
});
