import { request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

export interface SolicitationRecord {
  id: number;
  requisition: number;
  requisition_title: string;
  kind: 'RFQ' | 'RFP';
  instructions: string;
  closing_at: string;
  status: 'DRAFT' | 'PUBLISHED';
  effective_status: 'DRAFT' | 'PUBLISHED' | 'CLOSED';
  invitations?: Array<{ delivery_status: string; supplier_name?: string }>;
}

export const solicitationsApi = {
  list: (signal?: AbortSignal) => listRecords<SolicitationRecord>('/api/requisitions/solicitations/', signal),
  create: (payload: Pick<SolicitationRecord, 'requisition' | 'kind' | 'instructions' | 'closing_at'>) =>
    request<SolicitationRecord>('/api/requisitions/solicitations/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id: number, payload: Pick<SolicitationRecord, 'requisition' | 'kind' | 'instructions' | 'closing_at'>) =>
    request<SolicitationRecord>(`/api/requisitions/solicitations/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  publish: (id: number, suppliers: number[]) =>
    request<SolicitationRecord>(`/api/requisitions/solicitations/${id}/publish/`, {
      method: 'POST',
      body: JSON.stringify({ suppliers }),
    }),
};
