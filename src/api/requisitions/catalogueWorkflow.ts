import { request } from '../client.ts';

export interface CatalogueApprovalGroup {
  id: number;
  revision: number;
  procurement_class: 'academic' | 'non_academic' | 'shop_services';
  status: string;
  line_ids: number[];
  /** Who decided the group; null until an approver acts. */
  approver: number | null;
  reason: string;
  /** Null for reviewers, who get no prices. */
  reserved_amount: string | null;
  fulfilment_request: number | null;
  can_correct: boolean;
  /** An approver must claim the group before deciding it. */
  can_claim: boolean;
  claimed_by: number | null;
  claimed_by_name: string | null;
  can_decide: boolean;
}

export interface CatalogueWorkflowSummary {
  revision: number;
  groups: CatalogueApprovalGroup[];
  review_tasks: {
    id: number;
    group: number;
    revision: number;
    status: string;
    /** Set only on reviews from before items lost their reviewer categories. */
    reviewer_category: number | null;
    department: number | null;
    line_ids: number[];
    claimed_by: number | null;
    claimed_by_name: string | null;
    can_claim: boolean;
    can_decide: boolean;
    reason: string;
  }[];
  higher_approvals: {
    id: number;
    revision: number;
    level: number;
    name: string;
    status: string;
    required_approvals: number;
    can_decide: boolean;
  }[];
  /** For approvers while the request is open: the school or shop budget. */
  budget?: {
    id: number;
    name: string;
    amount: string;
    spent: string;
    reserved: string;
    /** Left after every reservation, this request's included. */
    available: string;
  } | null;
}

export function correctCatalogueGroup(id: number, revision: number, items: unknown[]) {
  return request<CatalogueWorkflowSummary>(
    `/api/requisitions/catalogue-approval-groups/${id}/correct/`,
    {
      method: 'POST',
      body: JSON.stringify({ revision, items }),
    },
  );
}

export interface CatalogueQueueEntry extends CatalogueWorkflowSummary {
  id: number;
  title: string;
  requester: number;
  status: string;
  requester_name?: string;
  /** Only shown when returned by the authorized workflow queue. */
  is_emergency?: boolean;
  request_type?: string;
  /** The school or shop the request is for. */
  destination?: string;
  required_date?: string | null;
  submitted_at?: string | null;
  /** Sum of the lines' estimates; lines without one count as zero. */
  total?: string;
}

export type CatalogueDecision = 'approve' | 'return' | 'reject';

/** The three kinds of work in this workflow, in the order they happen. */
export type CatalogueDecisionKind = 'review' | 'group' | 'higher';

/** Requests the signed-in person may read. The action flags say what they can do now. */
export const CATALOGUE_QUEUE_PATH = '/api/requisitions/catalogue-workflow/';

export function claimCatalogueApproval(groupId: number) {
  return request<CatalogueWorkflowSummary>(
    `/api/requisitions/catalogue-approval-groups/${groupId}/claim/`,
    { method: 'POST' },
  );
}

export function claimCatalogueReview(taskId: number) {
  return request<CatalogueWorkflowSummary>(
    `/api/requisitions/catalogue-review-tasks/${taskId}/claim/`,
    { method: 'POST' },
  );
}

const decisionPaths: Record<CatalogueDecisionKind, string> = {
  review: 'catalogue-review-tasks',
  group: 'catalogue-approval-groups',
  higher: 'catalogue-escalations',
};

export function decideCatalogueWork(
  kind: CatalogueDecisionKind,
  id: number,
  revision: number,
  action: CatalogueDecision,
  reason = '',
) {
  return request<CatalogueWorkflowSummary>(
    `/api/requisitions/${decisionPaths[kind]}/${id}/decision/`,
    { method: 'POST', body: JSON.stringify({ action, reason, revision }) },
  );
}
