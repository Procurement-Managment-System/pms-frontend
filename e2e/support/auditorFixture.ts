/**
 * Illustrative Internal Auditor answers for browser tests only. Routes the backend does not have
 * yet (role counts, request links and history, issues) follow docs/auditor-api-contract.md.
 *
 * mockApi matches the first key that the path starts with, so longer paths come first.
 */
import { rec, requisitionOverrides } from './requisitionFixture.ts';

const page = <T>(results: T[], count = results.length, extra: Record<string, unknown> = {}) => ({
  count,
  next: count > results.length ? '?page=2' : null,
  previous: null,
  results,
  ...extra,
});

const person = (id: number, name: string, role: string) => ({ id, name, role });

const events = [
  [
    1,
    'Brian Okello',
    'finance',
    'approve',
    'payments.Payment',
    'PAY-0560',
    {},
    '2026-11-24T07:42:08Z',
  ],
  [
    2,
    'Sarah Namuli',
    'procurement',
    'update',
    'procurement.PurchaseOrder',
    'PO-2026-0118',
    { unit_price: { from: '450000', to: '475000' } },
    '2026-11-24T06:15:42Z',
  ],
  [
    3,
    'David Ssempa',
    'department_head',
    'approve',
    'requisitions.Requisition',
    'REQ-1042',
    {},
    '2026-11-23T13:03:55Z',
  ],
  [
    4,
    'Sarah Chen',
    'requester',
    'create',
    'requisitions.Requisition',
    'REQ-1042',
    {},
    '2026-11-18T07:24:00Z',
  ],
  [
    5,
    'Joan Achieng',
    'budget_holder',
    'approve',
    'requisitions.Requisition',
    'REQ-1039',
    {},
    '2026-11-17T10:10:00Z',
  ],
].map(([id, actor_name, actor_role, action, object_type, object_repr, changes, created_at]) => ({
  id,
  actor: id,
  actor_name,
  actor_role,
  action,
  module: String(object_type).split('.')[0],
  object_type,
  object_id: '1042',
  object_repr,
  details: '',
  changes,
  status: 'success',
  ip_address: '10.12.4.27',
  user_agent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/130',
  created_at,
}));

const owner = person(7, 'David Mugisha', 'department_head');
const auditor = person(9, 'Grace Atim', 'auditor');

const issue = (
  id: number,
  title: string,
  severity: string,
  status: string,
  extra: Record<string, unknown> = {},
) => ({
  id,
  reference: `ISS-${String(id).padStart(4, '0')}`,
  title,
  severity,
  status,
  record_type: 'requisition',
  record_id: '1042',
  record_reference: 'REQ-1042',
  owner,
  due_date: '2026-12-05',
  overdue: false,
  escalated: false,
  follow_up_count: 0,
  replied_at: null,
  ...extra,
});

const issueRows = [
  issue(5, 'Quotation attached after approval', 'high', 'to_review', {
    replied_at: '2026-11-23T09:00:00Z',
  }),
  issue(4, 'Split purchase below tender limit', 'critical', 'to_review', {
    replied_at: '2026-11-22T09:00:00Z',
  }),
];

const issueDetail = {
  ...issueRows[0],
  description:
    'The supplier quotation was uploaded two days after the department head approved the request.',
  recommendation: 'Approvers should confirm quotations are attached before approving.',
  created_by: auditor,
  created_at: '2026-11-20T08:00:00Z',
  evidence: [
    { id: 1, name: 'approval-timeline.pdf', download_url: '/api/audit/issues/5/evidence/1/' },
  ],
  replies: [
    {
      id: 1,
      kind: 'owner_reply',
      author: owner,
      message:
        'The quotation was received by email before approval and uploaded later. Approvers have been reminded.',
      created_at: '2026-11-23T09:00:00Z',
      evidence: [],
    },
  ],
  timeline: [
    {
      ...events[3],
      id: 31,
      actor_name: 'Grace Atim',
      action: 'create',
      object_repr: 'Issue raised',
    },
    {
      ...events[3],
      id: 32,
      actor_name: 'David Mugisha',
      action: 'update',
      object_repr: 'Owner replied',
    },
  ],
};

export const auditorOverrides: Record<string, unknown> = {
  '/api/audit-logs/role-counts/': {
    total: 18402,
    counts: [
      { role: 'requester', count: 6120 },
      { role: 'department_head', count: 2210 },
      { role: 'budget_holder', count: 1980 },
      { role: 'finance', count: 3150 },
      { role: 'procurement', count: 4020 },
      { role: 'cfo', count: 310 },
      { role: 'board', count: 42 },
    ],
  },
  '/api/audit-logs/': page(events, 18402),
  '/api/audit/requests/1042/history/': page(events.slice(2), 2),
  '/api/audit/requests/1042/': {
    reference: 'REQ-1042',
    links: [
      { type: 'rfq', id: 41, reference: 'RFQ-0041', status: 'Closed' },
      { type: 'purchase_order', id: 118, reference: 'PO-2026-0118', status: 'Issued' },
    ],
    files: [
      {
        id: 1,
        source: 'requisition',
        name: 'quotation.png',
        uploaded_at: '2026-11-18T07:20:00Z',
        download_url: '/api/audit/documents/1/download/?type=requisition',
      },
    ],
    open_issues: [issueRows[0]],
  },
  '/api/audit/issues/5/': issueDetail,
  '/api/audit/issues/': page(issueRows, 2, {
    counts: { to_review: 2, awaiting_reply: 3, closed: 11 },
  }),
  '/api/audit/form-options/': { owners: [owner, person(8, 'Brian Okello', 'finance')] },
  ...requisitionOverrides,
};

export const auditRequest = rec;
