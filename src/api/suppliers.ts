import { download, request } from './client.ts';
import { listRecords } from '../hooks/useApiCollection.ts';

export interface ProcurementSupplier {
  id: number;
  name: string;
  email: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING' | 'REJECTED';
}

export interface StaffSupplier extends ProcurementSupplier {
  created_at?: string;
  registration_number: string | null;
  tax_id: string;
  contact_person: string;
  phone: string;
  city: string;
  country: string;
}
export interface StaffSupplierDocument {
  id: number;
  original_name: string;
  document_type: string;
  effective_status: string;
  expiry_date?: string | null;
  uploaded_at?: string;
}

export const suppliersApi = {
  list: (pending: boolean, signal?: AbortSignal) => listRecords<StaffSupplier>(
    pending ? '/api/suppliers/?status=PENDING&page_size=100' : '/api/suppliers/?page_size=100', signal,
  ),
  approve: (id: number) => request<StaffSupplier>(`/api/suppliers/${id}/approve/`, { method: 'POST' }),
  reject: (id: number, reason: string) => request<StaffSupplier>(`/api/suppliers/${id}/reject/`, {
    method: 'POST', body: JSON.stringify({ reason }),
  }),
  linkAccount: (id: number, userId: number, primary: boolean) => request(`/api/suppliers/${id}/accounts/`, {
    method: 'POST', body: JSON.stringify({ user_id: userId, is_primary: primary }),
  }),
  documents: (id: number, signal?: AbortSignal) => listRecords<StaffSupplierDocument>(`/api/suppliers/${id}/documents/`, signal),
  reviewDocument: (id: number, documentId: number, action: 'verify' | 'reject', comment: string) =>
    request<StaffSupplierDocument>(`/api/suppliers/${id}/documents/${documentId}/review/`, {
      method: 'PATCH', body: JSON.stringify({ action, comment }),
    }),
  downloadDocument: (id: number, document: StaffSupplierDocument) =>
    download(`/api/suppliers/${id}/documents/${document.id}/download/`, document.original_name),

  listActive(signal?: AbortSignal) {
    return listRecords<ProcurementSupplier>(
      '/api/suppliers/?status=ACTIVE&page_size=100',
      signal,
    );
  },
};
