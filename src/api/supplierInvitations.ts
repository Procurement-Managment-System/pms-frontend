import { request } from './client.ts';

export type SupplierInvitationStatus = 'PENDING' | 'REGISTERED' | 'EXPIRED' | 'REVOKED';

export interface SupplierInvitation {
  id: number;
  email: string;
  company_name: string;
  invited_by_name: string;
  solicitation: number | null;
  status: SupplierInvitationStatus;
  expires_at: string;
  email_sent_at: string | null;
  registered_supplier_status: string | null;
  rfq_invitation_status: 'PENDING' | 'SENT' | 'FAILED' | null;
}

export interface IssuedSupplierInvitation extends SupplierInvitation {
  link: string;
  email_sent: boolean;
}

export interface SupplierInvitationPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: SupplierInvitation[];
}

export interface SupplierInvitationDraft {
  email: string;
  company_name?: string;
  solicitation?: number;
}

interface Filters {
  status?: SupplierInvitationStatus;
  q?: string;
  solicitation?: number;
  page?: number;
}

const path = '/api/suppliers/invitations/';

export const supplierInvitationsApi = {
  list({ status, q, solicitation, page }: Filters, signal?: AbortSignal) {
    const query = new URLSearchParams();
    if (status) query.set('status', status);
    if (q?.trim()) query.set('q', q.trim());
    if (solicitation !== undefined) query.set('solicitation', String(solicitation));
    if (page && page > 1) query.set('page', String(page));
    return request<SupplierInvitationPage>(query.size ? `${path}?${query}` : path, { signal });
  },
  create(draft: SupplierInvitationDraft) {
    return request<IssuedSupplierInvitation>(path, {
      method: 'POST',
      body: JSON.stringify(draft),
    });
  },
  resend(id: number) {
    return request<IssuedSupplierInvitation>(`${path}${id}/resend/`, { method: 'POST' });
  },
  revoke(id: number) {
    return request<SupplierInvitation>(`${path}${id}/revoke/`, { method: 'POST' });
  },
};
