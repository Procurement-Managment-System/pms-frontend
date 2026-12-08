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
  amount: string;
  submitted_at: string;
  status: string;
  status_history: Array<{ id: number; from_status: string; to_status: string; changed_at: string; note: string }>;
  valid_until: string | null;
  delivery_days: number | null;
  delivery_date: string | null;
  delivery_terms: string;
  payment_terms: string;
  notes: string;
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
  awards: (signal?: AbortSignal) => listRecords<SupplierAward>('/api/suppliers/me/awards/', signal),
  award: (id: number, signal?: AbortSignal) => request<SupplierAward>(`/api/suppliers/me/awards/${id}/`, { signal }),
  deliveryUpdates: (orderId: number, signal?: AbortSignal) => listRecords<Record<string, unknown>>(`/api/suppliers/me/purchase-orders/${orderId}/delivery-updates/`, signal),
  addDeliveryUpdate: (orderId: number, payload: Record<string, unknown>) => request<Record<string, unknown>>(`/api/suppliers/me/purchase-orders/${orderId}/delivery-updates/`, { method: 'POST', body: JSON.stringify(payload) }),
};
