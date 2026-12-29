import { request, requestWithoutAuth, download } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

export type SourcingKind = 'RFQ' | 'RFP' | 'OPEN_TENDER' | 'RESTRICTED_TENDER' | 'DIRECT';
export type SourcingLot = {
  number: number;
  requisition_id: number;
  reference: string;
  title: string;
  department: string;
  scope: string;
  specifications: string;
  items: { name: string; details: string; quantity: number; unit: string }[];
  attachments: { id: number; name: string }[];
};
export type SolicitationPayload = {
  prepared_quotation?: number;
  requisition?: number;
  requisitions?: number[];
  kind: SourcingKind;
  instructions: string;
  closing_at: string;
  opening_at?: string | null;
  title?: string;
  procurement_rule?: number;
  shared_attachment_ids?: number[];
};
export interface SolicitationRecord {
  prepared_quotation?: number | null;
  id: number;
  requisition: number;
  requisition_title: string;
  kind: SourcingKind;
  title?: string;
  reference?: string;
  requisition_ids?: number[];
  procurement_rule?: number | null;
  opening_at?: string | null;
  shared_attachment_ids?: number[];
  document?: { title: string; instructions: string; lots: SourcingLot[] };
  instructions: string;
  closing_at: string;
  status: 'DRAFT' | 'PUBLISHED';
  effective_status: 'DRAFT' | 'PUBLISHED' | 'CLOSED';
  invitation_mode?: 'DIRECT' | 'INVITED' | 'OPEN';
  public_link?: string | null;
  invitations?: Array<{ delivery_status: string; supplier_name?: string; last_error?: string }>;
}

export const solicitationsApi = {
  options: (signal?: AbortSignal) =>
    request<{ minimum_suppliers: number }>('/api/requisitions/solicitations/options/', { signal }),
  quotes: (id: number) =>
    listRecords<{
      id: number;
      supplier_name: string;
      amount: string;
      currency: string;
      response: string;
      submitted_at: string;
    }>(`/api/requisitions/solicitations/${id}/quotes/`),
  get: (id: number, signal?: AbortSignal) =>
    request<SolicitationRecord>(`/api/requisitions/solicitations/${id}/`, { signal }),
  createBatch: (documents: SolicitationPayload[]) =>
    request<SolicitationRecord[]>('/api/requisitions/solicitations/batch/', {
      method: 'POST',
      body: JSON.stringify({ documents }),
    }),
  publishBatch: (documents: number[], suppliers: number[]) =>
    request<SolicitationRecord[]>('/api/requisitions/solicitations/batch/publish/', {
      method: 'POST',
      body: JSON.stringify({ documents, suppliers }),
    }),
  retry: (id: number) =>
    request<SolicitationRecord>(`/api/requisitions/solicitations/${id}/retry-invitations/`, {
      method: 'POST',
    }),
  discard: (id: number) =>
    request<void>(`/api/requisitions/solicitations/${id}/`, { method: 'DELETE' }),
  download: (item: SolicitationRecord, format: 'pdf' | 'docx') =>
    download(
      `/api/requisitions/solicitations/${item.id}/document/?file_format=${format}`,
      `${item.reference || item.kind + '-' + item.id}.${format}`,
    ),
  list: (signal?: AbortSignal) =>
    listRecords<SolicitationRecord>('/api/requisitions/solicitations/', signal),
  create: (payload: SolicitationPayload) =>
    request<SolicitationRecord>('/api/requisitions/solicitations/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id: number, payload: SolicitationPayload) =>
    request<SolicitationRecord>(`/api/requisitions/solicitations/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  publish: (id: number, suppliers: number[]) =>
    request<SolicitationRecord>(`/api/requisitions/solicitations/${id}/publish/`, {
      method: 'POST',
      body: JSON.stringify({ suppliers }),
    }),
  /** Moves every submitted quote of a closed solicitation to UNDER_EVALUATION and tells the suppliers. */
  startEvaluation: (id: number) =>
    request<{ changed: number }>(`/api/requisitions/solicitations/${id}/start-evaluation/`, {
      method: 'POST',
    }),
  clarifications: (id: number, signal?: AbortSignal) =>
    listRecords<SolicitationClarificationRecord>(
      `/api/requisitions/solicitations/${id}/clarifications/`,
      signal,
    ),
  respondToClarification: (
    id: number,
    clarificationId: number,
    answer: string,
    sharedWithAllInvitees: boolean,
  ) =>
    request<SolicitationClarificationRecord>(
      `/api/requisitions/solicitations/${id}/clarifications/${clarificationId}/respond/`,
      {
        method: 'PATCH',
        body: JSON.stringify({ answer, shared_with_all_invitees: sharedWithAllInvitees }),
      },
    ),
};

export interface SolicitationClarificationRecord {
  id: number;
  question: string;
  asked_at: string;
  answer: string;
  answered_at: string | null;
  published_at: string | null;
  shared_with_all_invitees: boolean;
}

export type SupplierInvitation = {
  id: number;
  reference: string;
  kind: SourcingKind;
  title: string;
  instructions: string;
  lots: SourcingLot[];
  closing_at: string;
  opening_at: string | null;
  effective_status: string;
  response_submitted: boolean;
};
export const supplierInvitationApi = {
  get: (token: string, signal?: AbortSignal) =>
    requestWithoutAuth<SupplierInvitation>(
      `/api/requisitions/supplier-invitations/${encodeURIComponent(token)}/`,
      { signal },
    ),
  respond: (token: string, amount: string, response: string) =>
    requestWithoutAuth(`/api/requisitions/supplier-invitations/${encodeURIComponent(token)}/`, {
      method: 'POST',
      body: JSON.stringify({ amount, response }),
    }),
  download: (token: string, reference: string, format: 'pdf' | 'docx') =>
    download(
      `/api/requisitions/supplier-invitations/${encodeURIComponent(token)}/document/?file_format=${format}`,
      `${reference}.${format}`,
      true,
    ),
  attachment: (token: string, id: number, name: string) =>
    download(
      `/api/requisitions/supplier-invitations/${encodeURIComponent(token)}/attachments/${id}/`,
      name,
      true,
    ),
};
