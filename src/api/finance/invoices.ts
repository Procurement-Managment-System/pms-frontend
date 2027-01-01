import { download, request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

export type InvoiceStatus = 'RECORDED' | 'VERIFIED' | 'REJECTED' | 'ON_HOLD';
export type InvoiceDecision = 'verify' | 'reject' | 'hold';

export interface FinanceInvoice {
  id: number;
  number: string;
  invoice_number: string;
  /** Goods invoices are recorded against a purchase order, service invoices against a contract. */
  purchase_order: number | null;
  po_number: string | null;
  contract?: number | null;
  invoice_date: string;
  due_date: string | null;
  amount: string;
  tax_amount: string;
  status: InvoiceStatus;
  match_status: 'MATCHED' | 'MISMATCH' | 'NOT_CHECKED';
  match_details: { checks?: { code: string; passed: boolean; reasons?: string[] }[] };
  recorded_by: number | null;
  decision_reason: string;
}

const matchLabels: Record<string, string> = {
  VERIFIED_RECEIPT_EXISTS: 'A verified receipt is required.',
  WITHIN_ORDERED_TOTAL: 'The invoice is more than the purchase order allows.',
  WITHIN_RECEIVED_VALUE: 'The invoice is more than the value of goods received.',
  SUPPLIER_AND_CURRENCY: 'The supplier or currency differs from the contract.',
  WITHIN_CONFIRMED_MILESTONES: 'The invoice is more than the milestones confirmed as delivered.',
};

export function invoiceMatchMessages(details: FinanceInvoice['match_details']): string[] {
  return (details?.checks ?? []).filter(check => !check.passed).map(check =>
    check.reasons?.length ? check.reasons.join(' ') : matchLabels[check.code] || 'An invoice check did not pass.',
  );
}

export interface PaymentReadiness {
  ordered_total: string;
  received_value: string;
  invoiced_total_recorded: string;
  invoiced_total_verified: string;
  paid_total: string;
  remaining_payable: string;
  receiving_status: string;
  valuation_warnings: string[];
  invoices: Pick<FinanceInvoice, 'id' | 'number' | 'invoice_number' | 'amount' | 'status' | 'match_status'>[];
}

export interface FinanceDocument {
  id: number;
  requisition_title: string;
  original_name: string;
  verification_status: 'pending' | 'verified' | 'rejected';
  verification_comment: string;
}

export const financeInvoicesApi = {
  list: (signal?: AbortSignal) => listRecords<FinanceInvoice>('/api/finance/invoices/', signal),
  record: (body: FormData) => request<FinanceInvoice>('/api/finance/invoices/', { method: 'POST', body }),
  detail: (id: number, signal?: AbortSignal) => request<FinanceInvoice>(`/api/finance/invoices/${id}/`, { signal }),
  document: (id: number, filename: string) => download(`/api/finance/invoices/${id}/document/`, filename),
  recheck: (id: number) => request<FinanceInvoice>(`/api/finance/invoices/${id}/recheck/`, { method: 'POST' }),
  decide(id: number, decision: InvoiceDecision, reason: string) {
    switch (decision) {
      case 'verify':
        return request<FinanceInvoice>(`/api/finance/invoices/${id}/verify/`, {
          method: 'POST', body: JSON.stringify({ override_reason: reason }),
        });
      case 'hold':
        return request<FinanceInvoice>(`/api/finance/invoices/${id}/hold/`, {
          method: 'POST', body: JSON.stringify({ reason }),
        });
      case 'reject':
        return request<FinanceInvoice>(`/api/finance/invoices/${id}/reject/`, {
          method: 'POST', body: JSON.stringify({ reason }),
        });
    }
  },
  readiness: (id: string) => request<PaymentReadiness>(`/api/finance/purchase-orders/${encodeURIComponent(id)}/payment-readiness/`),
  documents: (signal?: AbortSignal) => listRecords<FinanceDocument>('/api/finance/document-verifications/', signal),
  decideDocument: (id: number, decision: 'verified' | 'rejected', comment: string) =>
    request<FinanceDocument>(`/api/finance/document-verifications/${id}/decision/`, {
      method: 'POST', body: JSON.stringify({ decision, comment }),
    }),
};
