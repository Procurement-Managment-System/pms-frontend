import { request } from '../client.ts';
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
  kind: 'RFQ' | 'RFP' | 'OPEN_TENDER' | 'RESTRICTED_TENDER';
  instructions: string;
  closing_at: string;
  opening_at?: string | null;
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
  reference?: string;
  status: 'SUBMITTED' | 'UNDER_EVALUATION' | 'AWARDED' | 'NOT_SELECTED' | string;
  delivery_date?: string | null;
  delivery_days?: number | null;
  delivery_terms?: string;
  payment_terms?: string;
  valid_until?: string | null;
  notes?: string;
  lines?: Array<{ line_key: string; quantity: number; unit_price: string; line_total: string }>;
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
};
