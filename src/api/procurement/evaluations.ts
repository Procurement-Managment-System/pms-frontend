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
  createDeclaration: (payload: Pick<ConflictDeclarationRecord, 'requisition' | 'status' | 'details'>) =>
    request<ConflictDeclarationRecord>('/api/procurement/coi-declarations/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
