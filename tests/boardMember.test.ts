import assert from 'node:assert/strict';
import test from 'node:test';
import { accessProfileForRoles, can, roleProfiles } from '../src/access/roleProfiles.ts';
import { navigationForAccess } from '../src/config/navigation.ts';
import { pageForPath, pathForPage } from '../src/app/routes/pagePaths.ts';
import {
  boardDecisions,
  boardExceptionReasons,
  decisionRows,
  isBoardException,
  loadBoardQueue,
} from '../src/api/board/board.ts';
import {
  normalizeRequisition,
  type RequisitionTracking,
} from '../src/api/requisitions/requisitions.ts';

const originalFetch = globalThis.fetch;

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function installFetch(handler: (url: string, init?: RequestInit) => Response) {
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.includes('/auth/session/')) return jsonResponse({ csrfToken: 'test-csrf-token' });
    return handler(url, init);
  };
  return calls;
}

const pathOf = (url: string) => new URL(url, 'http://localhost').pathname;

test('Board group names open the Board Member workspace', () => {
  for (const role of ['Board', 'Board Member', 'board members', 'board-member', 'BOARD_MEMBER']) {
    assert.equal(accessProfileForRoles([role])?.id, 'board-member', role);
  }
  assert.equal(roleProfiles['board-member'].landingPage, 'Board approvals');
});

test('an account with another role as well keeps that role', () => {
  assert.equal(accessProfileForRoles(['Board', 'Budget Holder'])?.id, 'budget-holder');
  assert.equal(accessProfileForRoles(['CFO', 'Board Member'])?.id, 'cfo');
  assert.equal(accessProfileForRoles(['Department Head', 'Board'])?.id, 'department-head');
});

test('Board members see Board pages only and cannot create requisitions', () => {
  const profile = roleProfiles['board-member'];
  assert.deepEqual(
    navigationForAccess(profile.pages).map((item) => item.label),
    ['Board approvals', 'Board exceptions', 'Reports', 'Audit trail', 'Audit issues'],
  );
  assert.equal(can(profile, 'createRequisition'), false);
  assert.equal(can(profile, 'approveRequests'), false);
  assert.equal(can(profile, 'viewReports'), true);
  assert.ok(profile.pages.includes('Notifications'));
});

test('Board pages have their own addresses', () => {
  assert.equal(pathForPage('Board approvals'), '/board-approvals');
  assert.equal(pathForPage('Board exceptions'), '/board-exceptional-approvals');
  const profile = roleProfiles['board-member'];
  assert.equal(pageForPath('/', profile.pages, profile.landingPage), 'Board approvals');
  assert.equal(
    pageForPath('/board-exceptional-approvals', profile.pages, profile.landingPage),
    'Board exceptions',
  );
});

test('exceptional approvals are recognised from the request fields', () => {
  const normal = normalizeRequisition({ id: 1, items: [] });
  assert.equal(isBoardException(normal), false);
  assert.deepEqual(
    boardExceptionReasons({ ...normal, workflow_route_is_exception: true, is_emergency: true }),
    ['Exception approval route', 'Emergency request'],
  );
  assert.equal(
    isBoardException({ ...normal, budget_exception_requested_at: '2026-11-01T10:00:00Z' }),
    true,
  );
});

test('the Board queue loads each item with its full request details', async () => {
  const calls = installFetch((url) => {
    if (url.includes('/board/requisitions-for-review/'))
      return jsonResponse([
        {
          id: 7,
          title: 'Lab equipment',
          status: 'SUBMITTED',
          department: 'Science',
          requester: 'A. Okello',
          total: '4500000.00',
          submitted_at: '2026-11-20T08:00:00Z',
          board_level: 'Board review',
          requires_board_attention: true,
        },
        {
          id: 8,
          title: 'Buses',
          status: 'SUBMITTED',
          department: 'Transport',
          requester: 'B. Nakato',
          total: '90000000.00',
          submitted_at: null,
          board_level: 'Board review',
          requires_board_attention: true,
        },
      ]);
    if (pathOf(url) === '/backend/api/requisitions/7/')
      return jsonResponse({
        id: 7,
        title: 'Lab equipment',
        status: 'SUBMITTED',
        can_review: false,
        items: [{ id: 1, quantity: 2, estimated_unit_cost: 100 }],
      });
    return jsonResponse({ detail: 'Not found.' }, 404);
  });
  try {
    const records = await loadBoardQueue();
    assert.deepEqual(
      records.map((record) => record.id),
      [7, 8],
    );
    assert.ok(records.every((record) => record.can_review === true && record.can_return === false));
    assert.equal(records[0]?.items.length, 1);
    // A request whose details cannot be loaded still shows from the queue row.
    assert.equal(records[1]?.title, 'Buses');
    assert.equal(records[1]?.current_level_name, 'Board review');
    assert.equal(records[1]?.estimated_total, '90000000.00');
    assert.equal(
      pathOf(calls.find(({ url }) => url.includes('board'))!.url),
      '/backend/api/evaluations/board/requisitions-for-review/',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Board decisions go to the Board decision endpoint', async () => {
  const calls = installFetch((url) => {
    if (url.includes('/decision/'))
      return jsonResponse({ id: 9, status: 'SUBMITTED', decision: 'approved' });
    return jsonResponse({
      id: 9,
      title: 'Roof repairs',
      status: 'SUBMITTED',
      current_level_name: 'Finance',
      items: [],
    });
  });
  try {
    const approved = await boardDecisions.approve(9, 'Within the approved plan.');
    assert.equal(approved.can_review, false);
    assert.equal(approved.current_level_name, 'Finance');
    await boardDecisions.reject(9, "Not in this year's strategic plan.");
    const decisions = calls.filter(({ url }) => url.includes('/decision/'));
    assert.deepEqual(
      decisions.map(({ url }) => pathOf(url)),
      [
        '/backend/api/evaluations/board/requisitions/9/decision/',
        '/backend/api/evaluations/board/requisitions/9/decision/',
      ],
    );
    assert.deepEqual(JSON.parse(String(decisions[0]?.init?.body)), {
      decision: 'approved',
      comment: 'Within the approved plan.',
    });
    assert.deepEqual(JSON.parse(String(decisions[1]?.init?.body)), {
      decision: 'rejected',
      comment: "Not in this year's strategic plan.",
    });
    assert.ok(
      decisions.every(
        ({ init }) =>
          init?.method === 'POST' &&
          new Headers(init?.headers).get('X-CSRFToken') === 'test-csrf-token',
      ),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('a saved Board decision is not reported as failed when the refresh fails', async () => {
  installFetch((url) =>
    url.includes('/decision/')
      ? jsonResponse({ id: 11, status: 'REJECTED', decision: 'rejected' })
      : jsonResponse({ detail: 'Server error' }, 500),
  );
  try {
    const record = await boardDecisions.reject(11, 'Insufficient justification.');
    assert.equal(record.status, 'REJECTED');
    assert.equal(record.can_review, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('decision history lists reviews and returns, newest first, marking Board stages', () => {
  const tracking = {
    reviews: [
      {
        id: 1,
        decision: 'approved',
        decision_display: 'Approved',
        comment: 'Fine',
        reviewer: 2,
        reviewer_name: 'Head',
        level: 1,
        level_name: 'Department Head',
        created_at: '2026-11-01T09:00:00Z',
      },
      {
        id: 2,
        decision: 'rejected',
        decision_display: 'Rejected',
        comment: 'Too costly',
        reviewer: 3,
        reviewer_name: 'Chair',
        level: 4,
        level_name: 'Board review',
        created_at: '2026-11-03T09:00:00Z',
      },
    ],
  } as unknown as RequisitionTracking;
  const history = {
    requisition: 5,
    title: 'Desks',
    current_stage: null,
    pending_approvers: [],
    stages: [],
    history: [
      {
        id: 30,
        action: 'RETURN',
        stage: 'Budget Holder',
        stage_id: 2,
        approver: 'Holder',
        approver_id: 4,
        details: 'Add quotes',
        timestamp: '2026-11-02T09:00:00Z',
      },
      {
        id: 31,
        action: 'APPROVE',
        stage: 'Department Head',
        stage_id: 1,
        approver: 'Head',
        approver_id: 2,
        details: 'dup',
        timestamp: '2026-11-01T09:00:00Z',
      },
    ],
  };
  const rows = decisionRows(5, 'Desks', tracking, history);
  assert.deepEqual(
    rows.map((row) => [row.decision, row.stage, row.board]),
    [
      ['Rejected', 'Board review', true],
      ['Returned', 'Budget Holder', false],
      ['Approved', 'Department Head', false],
    ],
  );
});


test('invited Board members see only their assigned approval workspace', () => {
  const profile = accessProfileForRoles(['Board member (invited)']);
  assert.deepEqual(profile?.pages, ['Board approvals']);
  assert.equal(profile && can(profile, 'viewReports'), false);
});
