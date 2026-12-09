import { request } from '../client.ts';
import {
  normalizeRequisition,
  requisitionsApi,
  type RequisitionApprovalHistory,
  type RequisitionRecord,
  type RequisitionTracking,
} from '../requisitions/requisitions.ts';

/** A procurement request awaiting a Board decision (backend BRD-001, BoardRequisitionSerializer). */
export interface BoardClarification {
  id: number; question: string; member: string; response: string; created_at: string; resolved_at: string | null;
}
export interface BoardQueueItem {
  id: number;
  title: string;
  status: string;
  department: string | null;
  requester: string | null;
  /** Request total as a decimal string, e.g. "1250000.00". */
  total: string;
  submitted_at: string | null;
  /** Name of the Board/Committee approval stage the request is waiting at. */
  board_level: string | null;
  requires_board_attention: boolean;
  reference?: string;
  exceptional?: boolean;
  review_reason?: string;
  decision_due?: string | null;
  assigned_count?: number;
  votes_cast?: number;
  required_majority?: number;
  closed?: boolean;
  outcome?: string;
  clarifications?: BoardClarification[];
}

/** One page of the Board queue, as the backend paginates it. */
interface BoardQueuePage {
  count?: number;
  next?: string | null;
  results?: BoardQueueItem[];
}

/** The backend's "next" link is a full address; requests need only its path and query. */
function pathOfNextPage(next: string) {
  const url = new URL(next, 'http://placeholder.invalid');
  return `${url.pathname}${url.search}`;
}

export type BoardDecision = 'approved' | 'rejected' | 'abstained';

export interface BoardDecisionResult {
  id: number;
  status: string;
  decision: BoardDecision;
  receipt?: string;
  closed?: boolean;
  outcome?: string;
  votes_cast?: number;
  assigned_count?: number;
  required_majority?: number;
}

/** Approval stages that belong to the Board or a Committee (same rule as the backend). */
export const BOARD_STAGE_PATTERN = /\bboard\b/i;

export interface BoardPersonalDecision extends BoardQueueItem {
  my_vote: BoardDecision;
  voted_at: string;
  receipt: string;
  comment: string;
  closed_at: string | null;
}

export const boardApi = {
  clarify: (id: number, question: string) => request<BoardClarification>(
    `/api/evaluations/board/requisitions/${id}/clarifications/`,
    { method: 'POST', body: JSON.stringify({ question }) },
  ),
  listHistory: async (signal?: AbortSignal): Promise<BoardPersonalDecision[]> => {
    const items: BoardPersonalDecision[] = [];
    let path: string | null = '/api/evaluations/board/my-decisions/?page_size=100';
    for (let pages = 0; path && pages < 50; pages += 1) {
      const page: { results?: BoardPersonalDecision[]; next?: string | null } = await request(path, { signal });
      items.push(...(page.results ?? []));
      path = page.next ? pathOfNextPage(page.next) : null;
    }
    return items;
  },
  /** Requests whose current approval stage is a Board/Committee stage. Board members only. */
  listQueue: async (signal?: AbortSignal): Promise<BoardQueueItem[]> => {
    // The backend sends the queue in pages ({ count, next, results }); collect every page.
    // A plain list is still accepted.
    const items: BoardQueueItem[] = [];
    let path: string | null = '/api/evaluations/board/requisitions-for-review/?page_size=100';
    for (let pages = 0; path && pages < 50; pages += 1) {
      const page: BoardQueuePage | BoardQueueItem[] = await request<BoardQueuePage | BoardQueueItem[]>(path, {
        signal,
      });
      if (Array.isArray(page)) return page;
      items.push(...(page.results ?? []));
      path = page.next ? pathOfNextPage(page.next) : null;
    }
    return items;
  },

  /** Records the Board's decision; the backend requires a comment when rejecting. */
  decide: (id: number, decision: BoardDecision, comment = '') =>
    request<BoardDecisionResult>(`/api/evaluations/board/requisitions/${id}/decision/`, {
      method: 'POST',
      body: JSON.stringify({ decision, comment }),
    }),
};

/**
 * Why a Board item counts as an exceptional approval, from the fields the request already
 * carries. An empty list means it follows the normal route.
 */
export function boardExceptionReasons(record: RequisitionRecord): string[] {
  const reasons: string[] = [];
  if (record.workflow_route_is_exception) reasons.push('Exception approval route');
  if (record.is_emergency) reasons.push('Emergency request');
  if (record.budget_exception_requested_at) reasons.push('Budget exception requested');
  if (record.exception_authorized_at) reasons.push('Exception authorised');
  if (record.department_budget?.requires_exception || record.department_budget?.exceeds_available)
    reasons.push('Exceeds available budget');
  return reasons;
}

export const isBoardException = (record: RequisitionRecord) =>
  boardExceptionReasons(record).length > 0;

/** A queue row as a request record, for when the full request cannot be loaded. */
function recordFromQueueItem(item: BoardQueueItem): RequisitionRecord {
  return normalizeRequisition({
    id: item.id,
    title: item.title,
    status: item.status as RequisitionRecord['status'],
    department_name: item.department,
    requester_name: item.requester ?? '',
    submitted_at: item.submitted_at,
    estimated_total: item.total,
    current_level_name: item.board_level,
    items: [],
  });
}

async function inBatches<T, R>(values: T[], size: number, load: (value: T) => Promise<R>) {
  const results: R[] = [];
  for (let start = 0; start < values.length; start += size) {
    results.push(...(await Promise.all(values.slice(start, start + size).map(load))));
  }
  return results;
}

/** The latest record seen for each Board item, so a decision can update its row. */
const knownRecords = new Map<number, RequisitionRecord>();

/**
 * The Board queue with each request's full details (items, amounts, budget, exception fields).
 * Every item is decidable by the Board; returns go through the Department Head, not the Board.
 */
export async function loadBoardQueue(signal?: AbortSignal): Promise<RequisitionRecord[]> {
  const queue = await boardApi.listQueue(signal);
  return inBatches(queue, 6, async (item) => {
    let record: RequisitionRecord;
    try {
      record = await requisitionsApi.getVisible(item.id, signal);
    } catch (reason) {
      if (signal?.aborted) throw reason;
      record = recordFromQueueItem(item);
    }
    const merged: RequisitionRecord = {
      ...record,
      current_level_name: record.current_level_name ?? item.board_level,
      estimated_total: record.estimated_total ?? item.total,
      can_review: true,
      can_return: false,
    };
    knownRecords.set(item.id, merged);
    return merged;
  });
}

async function decideAndReload(id: number, decision: BoardDecision, comment: string) {
  const result = await boardApi.decide(id, decision, comment);
  // The decision is saved; a failed refresh must not report it as failed.
  const refreshed = await requisitionsApi.getVisible(id).catch(() => null);
  const base = refreshed ?? knownRecords.get(id) ?? normalizeRequisition({ id, items: [] });
  const record: RequisitionRecord = {
    ...base,
    status: (refreshed?.status ?? result.status) as RequisitionRecord['status'],
    can_review: false,
    can_return: false,
  };
  knownRecords.set(id, record);
  return record;
}

export const boardDecisions = {
  approve: (id: number, comment: string) => decideAndReload(id, 'approved', comment),
  reject: (id: number, reason: string) => decideAndReload(id, 'rejected', reason),
};

/** One recorded decision, in the shape DecisionHistoryTable shows. */
export interface BoardDecisionRow {
  key: string;
  requestId: number;
  requestTitle: string;
  stage: string | null;
  decision: string;
  reviewer: string | null;
  comment: string;
  at: string | null;
  board: boolean;
}

/**
 * A request's recorded decisions: approvals and rejections from its review history, plus
 * returns from its approval history (returns are not stored as reviews). Newest first.
 */
export function decisionRows(
  requestId: number,
  requestTitle: string,
  tracking: RequisitionTracking | null | undefined,
  history?: RequisitionApprovalHistory | null,
): BoardDecisionRow[] {
  const rows: BoardDecisionRow[] = (tracking?.reviews ?? []).map((review) => ({
    key: `review-${review.id}`,
    requestId,
    requestTitle,
    stage: review.level_name,
    decision: review.decision_display || review.decision,
    reviewer: review.reviewer_name,
    comment: review.comment,
    at: review.created_at,
    board: BOARD_STAGE_PATTERN.test(review.level_name ?? ''),
  }));
  for (const entry of history?.history ?? []) {
    if (!/return/i.test(entry.action)) continue;
    rows.push({
      key: `history-${entry.id}`,
      requestId,
      requestTitle,
      stage: entry.stage,
      decision: 'Returned',
      reviewer: entry.approver,
      comment: entry.details,
      at: entry.timestamp,
      board: BOARD_STAGE_PATTERN.test(entry.stage ?? ''),
    });
  }
  return rows.sort((a, b) => new Date(b.at ?? 0).getTime() - new Date(a.at ?? 0).getTime());
}
