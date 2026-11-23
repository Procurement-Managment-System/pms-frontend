import { download, request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

export interface PaymentRecord {
  id: number | string;
  requisition: number;
  procurement_reference: string;
  supplier_name: string;
  amount: string | number;
  currency: string;
  payment_date: string;
  payment_method: string;
  transaction_reference: string;
  notes: string;
  status: string;
  payment_status: string;
  confirmed_by: number;
  confirmed_at: string;
  evidence_original_name: string;
  evidence_url: string;
}

export type ConfirmPaymentResponse = PaymentRecord & {
  invoice_check: {
    verified_invoice_total: string;
    paid_total_after: string;
    status: 'NO_PURCHASE_ORDER' | 'NO_VERIFIED_INVOICE' | 'EXCEEDS_VERIFIED_INVOICES' | 'OK';
  };
};

export const paymentInvoiceMessages: Record<ConfirmPaymentResponse['invoice_check']['status'], string> = {
  NO_PURCHASE_ORDER: 'This purchase request has no purchase order.',
  NO_VERIFIED_INVOICE: 'No verified invoice was found for this purchase order.',
  EXCEEDS_VERIFIED_INVOICES: 'Total payments are more than the verified invoices.',
  OK: 'Verified invoices cover the total paid.',
};

/** The finance service stores payment details and attaches evidence to the referenced record. */
export function confirmCompletedPayment(payload: FormData) {
  return request<ConfirmPaymentResponse>('/api/finance/payments/confirm/', {
    method: 'POST',
    body: payload,
  });
}

export function listConfirmedPayments(signal?: AbortSignal) {
  return listRecords<PaymentRecord>('/api/finance/payments/?page_size=100', signal);
}

export function getConfirmedPayment(id: number | string, signal?: AbortSignal) {
  return request<PaymentRecord>(`/api/finance/payments/${encodeURIComponent(String(id))}/`, { signal });
}

export function downloadPaymentEvidence(id: number | string, filename: string) {
  return download(`/api/finance/payments/${encodeURIComponent(String(id))}/evidence/`, filename);
}
