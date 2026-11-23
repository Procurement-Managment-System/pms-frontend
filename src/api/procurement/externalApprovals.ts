import { listRecords } from '../../hooks/useApiCollection.ts';
import { request, requestWithoutAuth } from '../client.ts';

export type ExternalApprovalDecision = 'approved' | 'rejected';

export interface ExternalApprovalLinkRecord {
  id: number;
  requisition: number;
  requisition_title: string;
  token: string;
  approver_email: string;
  approver_name: string;
  expires_at: string;
  is_used: boolean;
  used_at: string | null;
  decision: ExternalApprovalDecision | '';
  decision_reason: string;
  creator_name: string;
  created_at: string;
  is_active: boolean;
  is_expired: boolean;
}

export interface ExternalApprovalReview {
  approver_name: string;
  approver_email: string;
  expires_at: string;
  is_used: boolean;
  is_expired: boolean;
  requisition: {
    id: number;
    title: string;
    status: string;
    status_display?: string;
    requester_name?: string;
    department_name?: string | null;
    justification?: string;
    required_date?: string | null;
    estimated_total?: number | string | null;
    items?: Array<{
      item_name?: string;
      catalogue_item_name?: string;
      custom_name?: string;
      quantity: number;
      unit?: string;
      unit_price?: number | string | null;
      notes?: string;
    }>;
  };
}

export const externalApprovalsApi = {
  list: (signal?: AbortSignal) =>
    listRecords<ExternalApprovalLinkRecord>('/api/procurement/external-approvals/', signal),
  create: (payload: {
    requisition: number;
    approver_email: string;
    approver_name: string;
    expires_at: string;
  }) =>
    request<ExternalApprovalLinkRecord>('/api/procurement/external-approvals/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  review: (token: string, signal?: AbortSignal) =>
    requestWithoutAuth<ExternalApprovalReview>(`/api/procurement/external-approvals/${encodeURIComponent(token)}/`, { signal }),
  decide: (token: string, decision: ExternalApprovalDecision, reason: string) =>
    requestWithoutAuth<ExternalApprovalLinkRecord>(
      `/api/procurement/external-approvals/${encodeURIComponent(token)}/decision/`,
      { method: 'POST', body: JSON.stringify({ decision, reason }) },
    ),
};
