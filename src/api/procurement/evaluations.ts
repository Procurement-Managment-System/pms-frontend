import { request, requestWithoutAuth } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

export interface BidEvaluationRecord {
  id: number;
  requisition: number;
  requisition_title: string;
  evaluated_by: number;
  evaluator_name: string;
  evaluation_date: string;
  criteria: string;
  score: string;
  recommendation: 'award' | 'reject' | 'rebid';
  notes: string;
}

export interface ConflictDeclarationRecord {
  id: number;
  requisition: number;
  requisition_title: string;
  declared_by: number;
  declarer_name: string;
  declaration_date: string;
  status: 'none' | 'declared' | 'recused';
  details: string;
  recused_at: string | null;
}

export interface ProcurementSolicitationRecord {
  id: number;
  reference: string;
  title: string;
  requisition: number;
  requisition_title: string;
  kind: 'RFQ' | 'RFP';
  instructions: string;
  closing_at: string;
  status: 'DRAFT' | 'PUBLISHED';
  effective_status: 'DRAFT' | 'PUBLISHED' | 'CLOSED';
}

export interface SupplierQuoteRecord {
  id: number;
  supplier_name: string;
  amount: string;
  currency: string;
  response: string;
  submitted_at: string;
}

export interface CommitteeCriterion {
  name: string;
  weight: string | number;
}

export interface CommitteeCriteria {
  technical_weight: string | number;
  financial_weight: string | number;
  technical: CommitteeCriterion[];
  financial: CommitteeCriterion[];
}

export interface CommitteeInvitationRecord {
  id: number;
  solicitation: number;
  reviewer_name: string;
  reviewer_email: string;
  quote_assignments: {
    quote_id: number;
    supplier_name: string;
    evaluation: null | {
      technical_score: string;
      financial_score: string;
      overall_score: string;
      recommendation: 'award' | 'reject' | 'rebid';
      notes: string;
      submitted_at: string;
    };
  }[];
  expires_at: string;
  submitted_at: string | null;
  delivery_status: 'PENDING' | 'SENT' | 'FAILED';
  delivery_error: string;
  status: 'open' | 'submitted' | 'expired' | 'revoked';
  declaration_status: '' | 'none' | 'declared' | 'recused';
  created_at: string;
  access_url?: string;
}

export interface CommitteePublicReview {
  reviewer_name: string;
  expires_at: string;
  submitted: boolean;
  declaration_status: '' | 'none' | 'declared' | 'recused';
  criteria: CommitteeCriteria;
  solicitation: {
    id: number;
    reference: string;
    kind: string;
    title: string;
    instructions: string;
    technical_specifications: string;
    items: { name: string; details: string; quantity: string; unit: string }[];
  };
  quotes: SupplierQuoteRecord[];
}

export interface CommitteeQuoteSubmission {
  quote_id: number;
  technical_scores: number[];
  financial_scores: number[];
  recommendation: 'award' | 'reject' | 'rebid';
  notes: string;
}

export const evaluationsApi = {
  listEvaluations: (signal?: AbortSignal) =>
    listRecords<BidEvaluationRecord>('/api/procurement/bid-evaluations/', signal),
  createEvaluation: (payload: Pick<BidEvaluationRecord, 'requisition' | 'criteria' | 'score' | 'recommendation' | 'notes'>) =>
    request<BidEvaluationRecord>('/api/procurement/bid-evaluations/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listDeclarations: (signal?: AbortSignal) =>
    listRecords<ConflictDeclarationRecord>('/api/procurement/coi-declarations/', signal),
  listSolicitations: (signal?: AbortSignal) =>
    listRecords<ProcurementSolicitationRecord>('/api/requisitions/solicitations/', signal),
  listQuotes: (solicitationId: number, signal?: AbortSignal) =>
    listRecords<SupplierQuoteRecord>(`/api/requisitions/solicitations/${solicitationId}/quotes/`, signal),
  createDeclaration: (payload: Pick<ConflictDeclarationRecord, 'requisition' | 'status' | 'details'>) =>
    request<ConflictDeclarationRecord>('/api/procurement/coi-declarations/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listCommitteeInvitations: (solicitationId: number, signal?: AbortSignal) =>
    request<CommitteeInvitationRecord[]>(`/api/procurement/committee-evaluations/invitations/?solicitation=${solicitationId}`, { signal }),
  createCommitteeInvitation: (payload: {
    solicitation: number;
    reviewer_name: string;
    reviewer_email: string;
    quote_ids: number[];
    expires_in_days: number;
    criteria: CommitteeCriteria;
  }) => request<CommitteeInvitationRecord>('/api/procurement/committee-evaluations/invitations/', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  revokeCommitteeInvitation: (invitationId: number) =>
    request<CommitteeInvitationRecord>(`/api/procurement/committee-evaluations/invitations/${invitationId}/revoke/`, { method: 'POST' }),
  getCommitteeReview: (token: string, signal?: AbortSignal) =>
    requestWithoutAuth<CommitteePublicReview>('/api/procurement/committee-evaluations/review/', {
      signal,
      headers: { 'X-Committee-Evaluation-Token': token },
    }),
  submitCommitteeReview: (token: string, payload: {
    declaration_status: 'none' | 'declared' | 'recused';
    declaration_details: string;
    evaluations: CommitteeQuoteSubmission[];
  }) => requestWithoutAuth<{
    submitted: boolean;
    submitted_at: string;
    declaration_status: string;
    evaluations_submitted: number;
  }>('/api/procurement/committee-evaluations/review/', {
    method: 'POST',
    headers: { 'X-Committee-Evaluation-Token': token },
    body: JSON.stringify(payload),
  }),
};
