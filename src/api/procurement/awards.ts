import { request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

export type AwardStatus = 'DRAFT' | 'FINALIZED';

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
  finalize: (solicitationId: number, awardId: number) =>
    request<AwardRecord>(`${base(solicitationId)}${awardId}/finalize/`, { method: 'POST' }),
};
