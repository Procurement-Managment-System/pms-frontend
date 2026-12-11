import { request } from '../client.ts';

export interface CatalogueApprovalGroup {
  id: number;
  revision: number;
  procurement_class: 'academic' | 'non_academic' | 'shop_services';
  status: string;
  line_ids: number[];
  approver: number;
  reason: string;
  reserved_amount: string;
  fulfilment_request: number | null;
  can_correct: boolean;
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
    reviewer_category: number;
    department: number;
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
