import { request } from './client.ts';
import { listRecords } from '../hooks/useApiCollection.ts';

export interface SupplierRFQ {
  invitation_id: number;
  reference: string;
  title: string;
  kind: string;
  /** Readable type, e.g. "Request for proposal" (backend item B1). */
  kind_display?: string;
  closing_at: string;
  effective_status: string;
  quote_status: string | null;
  items: Array<{ name?: string; details?: string; quantity?: number; unit?: string }>;
  lots: Array<{ title?: string; department?: string; specifications?: string; scope?: string; items?: SupplierRFQ['items'] }>;
  attachments: Array<{ id: number; name: string; download_url: string }>;
}

export interface SupplierQuotation {
  id: number;
  reference: string;
  solicitation_title: string;
  solicitation_reference: string;
  solicitation_closing_at: string;
  solicitation_opening_at: string | null;
  solicitation_effective_status: string;
  solicitation_responses_open: boolean;
  amount: string;
  original_amount: string | null;
  original_lines: Array<{ line_key: string; quantity: number; unit_price: string; line_total: string }> | null;
  submitted_at: string;
  status: string;
  status_history: Array<{ id: number; from_status: string; to_status: string; changed_at: string; note: string }>;
  valid_until: string | null;
  delivery_days: number | null;
  delivery_date: string | null;
  delivery_terms: string;
  payment_terms: string;
  notes: string;
  lines: Array<{ line_key: string; quantity: number; unit_price: string; line_total: string }>;
  negotiations: Array<{ id: number; actor: 'PROCUREMENT' | 'SUPPLIER'; action: 'OFFER' | 'ACCEPTED' | 'DECLINED'; amount: string | null; lines: Array<{ line_key: string; quantity: number; unit_price: string; line_total: string }> | null; message: string; actor_name: string; created_at: string }>;
}

export interface SupplierProfile {
  id: number; name: string; registration_number: string | null; tax_id: string | null;
  business_type: string; website: string; country: string; city: string; postal_code: string;
  incorporation_date?: string | null; categories: number[]; contact_person: string; email: string;
  phone: string; address: string; status: string;
}

export interface SupplierDocument {
  id: number; document_type: string; original_name: string; expiry_date: string | null;
  status: 'PENDING_REVIEW' | 'VERIFIED' | 'REJECTED'; effective_status: string; uploaded_at: string; reviewed_at?: string | null;
  review_comment?: string;
}

export interface SupplierPurchaseOrder {
  id: number; reference: string; status: string; receiving_status: string; lines: Array<Record<string, unknown>>;
  total: string; currency: string; delivery_address: string; expected_delivery_date: string | null;
  terms: string; acknowledged_at: string | null; acknowledgement_note: string; disputed_at: string | null;
  dispute_reason: string; latest_delivery_update: Record<string, unknown> | null;
}

export interface SupplierAward {
  id: number; reference: string; solicitation?: number; requisition?: number; winning_quote?: number | null;
  winning_quote_reference?: string; justification?: string; awarded_at?: string; status: string;
  finalized_at?: string | null; outcome?: string; purchase_order?: { id: number; reference: string; status: string } | null;
}

export interface SupplierContract {
  id: number; reference: string; title: string; kind: string; value: string; currency: string;
  start_date: string; end_date: string; notice_days: number; description: string; obligations: string;
  /** APPROVED, CLOSED or TERMINATED: a supplier never sees a contract before it is approved. */
  status: string; display_status: string;
  requisition: number | null; award: number | null; award_reference: string | null;
  milestones: Array<{ id: number; title: string; due_date: string; obligation: string; amount: string | null; completed_at: string | null }>;
  documents: Array<{ id: number; title: string; uploaded_at: string }>;
  supplier_acknowledged_at: string | null; supplier_acknowledgement_note: string;
}

export interface SupplierClarification {
  id: number; question: string; asked_at: string; answer: string; answered_at: string | null;
  published_at: string | null; shared_with_all_invitees: boolean;
}

export const supplierPortalApi = {
  claimPublicTender: (token: string, signal?: AbortSignal) => request<{ invitation_id: number }>('/api/suppliers/me/public-tender/claim/', { method: 'POST', body: JSON.stringify({ token }), signal }),
  rfqs: (signal?: AbortSignal) => listRecords<SupplierRFQ>('/api/suppliers/me/rfqs/', signal),
  rfq: (id: number, signal?: AbortSignal) => request<SupplierRFQ>(`/api/suppliers/me/rfqs/${id}/`, { signal }),
  downloadRFQAttachment: (path: string, signal?: AbortSignal) => request<Blob>(path, { signal }, false, 'blob'),
  clarifications: (id: number, signal?: AbortSignal) => listRecords<SupplierClarification>(`/api/suppliers/me/rfqs/${id}/clarifications/`, signal),
  askClarification: (id: number, question: string) => request<SupplierClarification>(`/api/suppliers/me/rfqs/${id}/clarifications/`, { method: 'POST', body: JSON.stringify({ question }) }),
  submitQuote: (id: number, payload: Record<string, unknown>) => request<Record<string, unknown>>(`/api/suppliers/me/rfqs/${id}/quote/`, { method: 'POST', body: JSON.stringify(payload) }),
  uploadQuoteAttachment: (id: number, file: File) => { const form = new FormData(); form.append('file', file); return request<Record<string, unknown>>(`/api/suppliers/me/rfqs/${id}/quote/attachments/`, { method: 'POST', body: form }); },
  quotations: (signal?: AbortSignal) => listRecords<SupplierQuotation>('/api/suppliers/me/quotations/', signal),
  quotation: (id: number, signal?: AbortSignal) => request<SupplierQuotation>(`/api/suppliers/me/quotations/${id}/`, { signal }),
  negotiateQuotation: (id: number, payload: { action: 'OFFER' | 'ACCEPTED' | 'DECLINED'; amount?: string; lines?: Array<{ line_key: string; quantity: number; unit_price: string }>; message?: string }) => request<SupplierQuotation['negotiations'][number]>(`/api/suppliers/me/quotations/${id}/negotiations/`, { method: 'POST', body: JSON.stringify(payload) }),
  profile: (signal?: AbortSignal) => request<SupplierProfile>('/api/suppliers/me/', { signal }),
  updateProfile: (payload: Partial<SupplierProfile>) => request<SupplierProfile>('/api/suppliers/me/', { method: 'PATCH', body: JSON.stringify(payload) }),
  documents: (signal?: AbortSignal) => listRecords<SupplierDocument>('/api/suppliers/me/documents/', signal),
  uploadDocument: (form: FormData) => request<SupplierDocument>('/api/suppliers/me/documents/', { method: 'POST', body: form }),
  deleteDocument: (id: number) => request<void>(`/api/suppliers/me/documents/${id}/`, { method: 'DELETE' }),
  downloadDocument: (id: number, signal?: AbortSignal) => request<Blob>(`/api/suppliers/me/documents/${id}/download/`, { signal }, false, 'blob'),
  purchaseOrders: (signal?: AbortSignal) => listRecords<SupplierPurchaseOrder>('/api/suppliers/me/purchase-orders/', signal),
  purchaseOrder: (id: number, signal?: AbortSignal) => request<SupplierPurchaseOrder>(`/api/suppliers/me/purchase-orders/${id}/`, { signal }),
  acknowledgePurchaseOrder: (id: number, note = '') => request<SupplierPurchaseOrder>(`/api/suppliers/me/purchase-orders/${id}/acknowledge/`, { method: 'POST', body: JSON.stringify({ note }) }),
  disputePurchaseOrder: (id: number, reason: string) => request<SupplierPurchaseOrder>(`/api/suppliers/me/purchase-orders/${id}/dispute/`, { method: 'POST', body: JSON.stringify({ reason }) }),
  contracts: (signal?: AbortSignal) => request<SupplierContract[]>('/api/suppliers/me/contracts/', { signal }),
  contract: (id: number, signal?: AbortSignal) => request<SupplierContract>(`/api/suppliers/me/contracts/${id}/`, { signal }),
  acknowledgeContract: (id: number, note = '') => request<SupplierContract>(`/api/suppliers/me/contracts/${id}/acknowledge/`, { method: 'POST', body: JSON.stringify({ note }) }),
  contractDocumentPath: (id: number, documentId: number) => `/api/suppliers/me/contracts/${id}/documents/${documentId}/download/`,
  awards: (signal?: AbortSignal) => listRecords<SupplierAward>('/api/suppliers/me/awards/', signal),
  award: (id: number, signal?: AbortSignal) => request<SupplierAward>(`/api/suppliers/me/awards/${id}/`, { signal }),
  deliveryUpdates: (orderId: number, signal?: AbortSignal) => listRecords<Record<string, unknown>>(`/api/suppliers/me/purchase-orders/${orderId}/delivery-updates/`, signal),
  addDeliveryUpdate: (orderId: number, payload: Record<string, unknown>) => request<Record<string, unknown>>(`/api/suppliers/me/purchase-orders/${orderId}/delivery-updates/`, { method: 'POST', body: JSON.stringify(payload) }),
};
