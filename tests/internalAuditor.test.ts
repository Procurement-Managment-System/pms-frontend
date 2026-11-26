import assert from 'node:assert/strict';
import test from 'node:test';
import { accessProfileForRoles, can, roleProfiles } from '../src/access/roleProfiles.ts';
import { navigationForAccess } from '../src/config/navigation.ts';
import { pageForPath, pathForPage } from '../src/app/routes/pagePaths.ts';
import { canOpenWorkspaceAddress } from '../src/app/routes/workspaceAddress.ts';
import { referenceSidebarMenu } from '../src/components/layout/sidebar/navGroups.ts';
import { ApiError } from '../src/api/client.ts';
import {
  auditorApi,
  auditQuery,
  auditUnavailableMessage,
  normalizeOverview,
  normalizeRecordDetail,
  normalizeRecordPage,
  parseRecordKey,
  recordKey,
} from '../src/api/audit/auditor.ts';
import { AUDITOR_PAGES } from '../src/pages/auditor/auditorPages.ts';
import { changeSummary, fieldChanges } from '../src/pages/auditor/auditTrailFormat.ts';
import { formatDuration, periodRange, statusTone } from '../src/pages/auditor/auditorHelpers.ts';

const originalFetch = globalThis.fetch;
const profile = roleProfiles['internal-auditor'];

function installFetch(handler: (url: string, init?: RequestInit) => Response) {
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.includes('/auth/session/')) {
      return new Response(JSON.stringify({ csrfToken: 'test-csrf-token' }), {
        headers: { 'content-type': 'application/json' },
      });
    }
    return handler(url, init);
  };
  return calls;
}

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('auditor group names open the Internal Auditor workspace', () => {
  for (const role of [
    'Internal Auditor',
    'internal_auditor',
    'Auditor',
    'INTERNAL-AUDITOR',
    'Internal Audit',
  ]) {
    assert.equal(accessProfileForRoles([role])?.id, 'internal-auditor', role);
  }
  assert.equal(profile.landingPage, 'Audit overview');
});

test('an account that also holds an operational role keeps that role', () => {
  assert.equal(accessProfileForRoles(['Auditor', 'Finance'])?.id, 'finance');
  assert.equal(
    accessProfileForRoles(['Procurement Officer', 'Internal Auditor'])?.id,
    'procurement-officer',
  );
});

test('the auditor has read-only access: no create, review or approve capability', () => {
  assert.equal(can(profile, 'createRequisition'), false);
  assert.equal(can(profile, 'reviewRequests'), false);
  assert.equal(can(profile, 'approveRequests'), false);
  assert.equal(can(profile, 'manageProcurement'), false);
  assert.ok(!profile.pages.includes('Requests'));
  assert.ok(!profile.pages.includes('Create Requisition'));
});

test('the auditor sidebar lists the audit pages in order, grouped as designed', () => {
  const items = navigationForAccess(profile.pages);
  assert.deepEqual(
    items.map((item) => item.label),
    AUDITOR_PAGES,
  );
  const menu = referenceSidebarMenu({
    role: profile.id,
    items,
    requestItems: [],
    showDashboard: false,
    showCreateRequisition: false,
    showUserDirectory: false,
  });
  assert.equal(menu.overview?.label, 'Audit overview');
  assert.deepEqual(
    menu.groups.map((group) => [
      group.title,
      group.items.map((item) => item.displayLabel || item.label),
    ]),
    [
      ['Records', ['Procurement records', 'Financial records', 'Audit trail']],
      ['Audit review', ['Exceptions', 'Findings']],
      ['Reporting', ['Audit reports']],
    ],
  );
});

test('every auditor page has its own address and only auditors can open them', () => {
  for (const page of AUDITOR_PAGES) {
    const path = pathForPage(page);
    assert.ok(path, page);
    assert.equal(pageForPath(path, profile.pages, profile.landingPage), page);
    assert.ok(canOpenWorkspaceAddress(profile, path), path);
  }
  assert.equal(canOpenWorkspaceAddress(profile, '/requisitions/new'), false);
  assert.equal(canOpenWorkspaceAddress(roleProfiles.finance, '/audit-findings'), false);
});

test('record keys round-trip through the address and reject unknown types', () => {
  assert.equal(recordKey({ type: 'purchase_order', id: 112 }), 'purchase_order-112');
  assert.deepEqual(parseRecordKey('purchase_order-112'), { type: 'purchase_order', id: 112 });
  assert.equal(parseRecordKey('payroll-4'), null);
  assert.equal(parseRecordKey('requisition-abc'), null);
  assert.equal(parseRecordKey(null), null);
});

test('query strings drop empty and false filters', () => {
  assert.equal(
    auditQuery({ type: '', search: 'gloves', flagged: false, page: 2 }),
    '?search=gloves&page=2',
  );
  assert.equal(auditQuery({ flagged: true }), '?flagged=true');
  assert.equal(auditQuery({}), '');
});

test('normalizers never invent figures for a missing or partial answer', () => {
  const overview = normalizeOverview([]);
  assert.equal(overview.procurement.total_requisitions, null);
  assert.equal(overview.financial_position, null);
  assert.deepEqual(overview.activity, []);
  assert.deepEqual(overview.attention.items, []);
  const page = normalizeRecordPage({ count: 3, results: [{ id: 1 }], type_counts: { all: 3 } });
  assert.equal(page.count, 3);
  assert.deepEqual(page.type_counts, { all: 3 });
  assert.deepEqual(page.schools, []);
  assert.throws(() => normalizeRecordDetail([]), ApiError);
  const detail = normalizeRecordDetail({
    id: 7,
    type: 'requisition',
    reference: 'REQ-0007',
    financial: { lines: null },
  });
  assert.deepEqual(detail.approvals, []);
  assert.deepEqual(detail.checks, []);
  assert.equal(detail.documents_attached, 0);
  assert.deepEqual(detail.financial?.lines, []);
  assert.equal(detail.financial?.payment, null);
});

test('the overview reads the backend audit/overview response', () => {
  const overview = normalizeOverview({
    procurement_activity: {
      counts: {
        total_requisitions: 12,
        by_status: { APPROVED: 4, RETURNED_FOR_REVISION: 1, DRAFT: 7 },
        purchase_orders: 3,
        deliveries: 2,
        contracts: 1,
      },
      recent: [],
    },
    approvals: {
      counts: {
        pending_requisitions: 2,
        approved_requisitions: 4,
        returned_requisitions: 1,
        rejected_requisitions: 0,
        active_delegations: 1,
      },
      recent: [{ id: 9, action: 'approve' }],
    },
    financial_records: {
      counts: {
        by_payment_status: { UNPAID: 10, PAID: 2 },
        payments_recorded: 2,
        budget_exception_requested: 1,
        budget_exception_authorized: 0,
      },
      recent_payments: [
        { id: 5, requisition_id: 3, amount: '250000.00', currency: 'UGX', status: 'CONFIRMED' },
      ],
    },
    exceptions: {
      counts: { emergency: 1, returned: 1, rejected: 0, legal_hold: 0 },
      items: [{ id: 3, title: 'Lab stools', status: 'RETURNED_FOR_REVISION', is_emergency: true }],
    },
    audit_items: {
      counts: { total: 40, by_module: { requisitions: 30, approvals: 10 } },
      recent: [],
    },
    generated_at: '2026-11-25T08:00:00Z',
  });
  assert.equal(overview.procurement.total_requisitions, 12);
  assert.deepEqual(overview.procurement.by_status[0], {
    key: 'DRAFT',
    label: 'Draft',
    count: 7,
  });
  assert.equal(overview.procurement.by_status[2].label, 'Returned for revision');
  assert.equal(overview.approvals.pending, 2);
  assert.equal(overview.approvals.recent.length, 1);
  assert.equal(overview.financial.payments_recorded, 2);
  assert.equal(overview.financial.recent_payments[0].amount, '250000.00');
  assert.deepEqual(
    overview.attention.counts.map((item) => item.label),
    ['Emergency requests', 'Returned for revision'],
  );
  assert.deepEqual(overview.attention.items[0].reasons, ['Emergency', 'Returned']);
  assert.equal(overview.audit_items.total, 40);
  assert.equal(overview.audit_items.by_module[0].label, 'Requisitions');
  assert.equal(overview.financial_position, null);
});

test('a missing route or refused permission reads as audit access not being available', () => {
  assert.match(
    auditUnavailableMessage(new ApiError('Not found', 404), 'exceptions'),
    /not available yet/,
  );
  assert.match(
    auditUnavailableMessage(new ApiError('Forbidden', 403), 'exceptions'),
    /does not have audit access/,
  );
  assert.equal(auditUnavailableMessage(new ApiError('Server said no', 500)), 'Server said no');
});

test('records are read with filters and the auditor list endpoint', async () => {
  const calls = installFetch(
    () =>
      new Response(JSON.stringify({ count: 0, next: null, previous: null, results: [] }), {
        headers: { 'content-type': 'application/json' },
      }),
  );
  await auditorApi.records({ type: 'purchase_order', search: 'desk', page: 2, page_size: 10 });
  const call = calls.find((item) => item.url.includes('/api/audit/records/'));
  assert.ok(call);
  const url = new URL(call.url, 'http://localhost');
  assert.equal(url.searchParams.get('type'), 'purchase_order');
  assert.equal(url.searchParams.get('search'), 'desk');
  assert.equal(url.searchParams.get('page'), '2');
  assert.equal(call.init?.method ?? 'GET', 'GET');
});

test('flagging an exception posts multipart form data with the evidence files', async () => {
  const calls = installFetch(
    () =>
      new Response(JSON.stringify({ id: 21, reference: 'EXC-0021' }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      }),
  );
  const created = await auditorApi.flagException({
    record_type: 'purchase_order',
    record_id: 112,
    type: 'paid_above_receipt',
    severity: 'medium',
    description: 'Invoice bills ten pairs of gloves but nine were received.',
    evidence_document_ids: [31, 32],
    files: [new File(['x'], 'note.pdf', { type: 'application/pdf' })],
  });
  assert.equal(created.reference, 'EXC-0021');
  const call = calls.find((item) => item.url.includes('/api/audit/exceptions/'));
  assert.ok(call);
  assert.equal(call.init?.method, 'POST');
  const body = call.init?.body as FormData;
  assert.ok(body instanceof FormData);
  assert.equal(body.get('record_type'), 'purchase_order');
  assert.equal(body.get('evidence_document_ids'), '[31,32]');
  assert.equal(body.get('responder_id'), null);
  assert.equal((body.get('evidence_files') as File).name, 'note.pdf');
});

test('audit trail changes show before and after values', () => {
  const update = {
    id: 1,
    actor: 2,
    actor_name: 'Sarah Namuli',
    action: 'update',
    module: 'requisitions',
    object_repr: 'PO-2026-0118',
    details: '',
    status: 'success',
    created_at: '2026-11-24T06:15:42Z',
    changes: { unit_price: { from: '450000', to: '475000' }, total: { from: '1', to: '2' } },
  };
  assert.deepEqual(fieldChanges(update)[0], {
    field: 'Unit price',
    before: '450000',
    after: '475000',
  });
  assert.equal(changeSummary(update), 'Unit price 450000 → 475000 (+1 more)');
  assert.equal(
    changeSummary({ ...update, action: 'approve', details: 'Stage: Finance' }),
    'Stage: Finance',
  );
});

test('helpers format timings, periods and status tones', () => {
  assert.equal(formatDuration(84_480), '23h 28m');
  assert.equal(formatDuration(619_200), '7d 4h');
  assert.equal(formatDuration(null), '—');
  assert.deepEqual(periodRange('year', new Date('2026-11-24T09:00:00Z')), {
    date_from: '2026-07-01',
    date_to: '2026-11-24',
  });
  assert.deepEqual(periodRange('year', new Date('2026-03-10T09:00:00Z')), {
    date_from: '2025-07-01',
    date_to: '2026-03-10',
  });
  assert.equal(periodRange('30', new Date('2026-11-24T09:00:00Z')).date_from, '2026-10-26');
  assert.equal(statusTone('PAID'), 'success');
  assert.equal(statusTone('RETURNED'), 'danger');
  assert.equal(statusTone('PENDING_APPROVAL'), 'warning');
});
