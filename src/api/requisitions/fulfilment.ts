import { download, request } from '../client.ts';

/** Where a service milestone stands from the requester's point of view. */
export type MilestoneStatus = 'NOT_STARTED' | 'AWAITING_CONFIRMATION' | 'CONFIRMED' | 'RETURNED' | 'REJECTED';

export type MilestoneEvidence = { id: number; title: string; description?: string; file_name?: string; download_url?: string | null };

export type ServiceMilestone = {
  id: number;
  title: string;
  due_date: string;
  amount: number | string;
  status: MilestoneStatus;
  /** When the supplier marked the milestone done. */
  marked_done_at?: string | null;
  evidence?: MilestoneEvidence[];
  /** True when this user may confirm the milestone now. */
  can_confirm?: boolean;
};

/** The purchase order covering a requisition's goods lines. */
export type RequisitionPurchaseOrderSummary = {
  id: number;
  reference: string;
  supplier_name: string;
  total: number | string;
  currency?: string;
  status: string;
  status_display?: string;
};

/** The contract covering a requisition's service lines. */
export type RequisitionContractSummary = {
  id: number;
  reference: string;
  status: string;
  status_display?: string;
  supplier_name?: string;
  value?: number | string;
  currency?: string;
  terms?: string;
  milestones?: ServiceMilestone[];
};

export type MilestoneDecision = 'CONFIRMED' | 'RETURNED' | 'REJECTED';

/** See docs/service-confirmation-api-contract.md. */
export const fulfilmentApi = {
  confirmMilestone: (contractId: number, milestoneId: number, body: { decision: MilestoneDecision; comment: string }) =>
    request<ServiceMilestone>(`/api/contracts/${contractId}/milestones/${milestoneId}/confirmation/`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  downloadEvidence: (evidence: MilestoneEvidence) =>
    evidence.download_url ? download(evidence.download_url, evidence.file_name || evidence.title) : Promise.resolve(),
};
