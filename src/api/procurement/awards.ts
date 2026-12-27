import { request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

export type AwardStatus = 'DRAFT' | 'FINALIZED';
export type AwardBudgetRevision = 'NOT_REQUIRED' | 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AwardRecord {
  id: number;
  reference: string;
  solicitation: number;
  requisition: number;
  winning_quote: number;
  winning_quote_reference: string;
  bid_evaluation: number | null;
  justification: string;
  awarded_by: number;
  awarded_at: string;
  status: AwardStatus;
  finalized_at: string | null;
  finalized_by: number | null;
  finalized_by_name: string | null;
  /** An award above the approved amount waits for Finance to approve the higher amount. */
  budget_revision_status?: AwardBudgetRevision;
  budget_revision_amount?: string | null;
  budget_revision_note?: string;
  budget_revision_decided_by_name?: string | null;
  budget_revision_decided_at?: string | null;
  approved_amount?: string;
  requisition_title?: string;
  supplier_name?: string;
  award_amount?: string;
  /** What the award leads to (backend item B7); the frontend works it out from the request type until then. */
  next_document?: 'PURCHASE_ORDER' | 'CONTRACT' | 'BOTH';
}

export interface AwardCreatePayload {
  winning_quote: number;
  bid_evaluation?: number | null;
  justification: string;
}

const base = (solicitationId: number) => `/api/requisitions/solicitations/${solicitationId}/awards/`;

export const awardsApi = {
  list: (solicitationId: number, signal?: AbortSignal) =>
    listRecords<AwardRecord>(base(solicitationId), signal),
  /** Saves a draft award. The backend requires a closed solicitation and an Award recommendation. */
  create: (solicitationId: number, payload: AwardCreatePayload) =>
    request<AwardRecord>(base(solicitationId), {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  /** Finalizes the award: the winning quote becomes AWARDED, the others NOT_SELECTED, and every supplier is notified. */
  finalize: (solicitationId: number, awardId: number, nextDocument?: 'PURCHASE_ORDER' | 'CONTRACT') =>
    request<AwardRecord>(`${base(solicitationId)}${awardId}/finalize/`, {
      method: 'POST',
      ...(nextDocument ? { body: JSON.stringify({ next_document: nextDocument }) } : {}),
    }),
  /** Finance: awards above the approved amount that wait for a decision. */
  budgetRevisions: (signal?: AbortSignal) =>
    request<AwardRecord[]>('/api/requisitions/awards/budget-revisions/', { signal }),
  /** Finance approves the higher amount, or rejects it with a reason. */
  decideBudgetRevision: (solicitationId: number, awardId: number, decision: 'approve' | 'reject', note: string) =>
    request<AwardRecord>(`${base(solicitationId)}${awardId}/budget-revision/`, {
      method: 'POST',
      body: JSON.stringify({ decision, note }),
    }),
};
