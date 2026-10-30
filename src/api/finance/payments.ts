import { request } from '../client.ts';

export interface ConfirmPaymentResponse {
  id: number | string;
  procurement_reference: string;
  status: string;
}

/** The finance service stores payment details and attaches evidence to the referenced record. */
export function confirmCompletedPayment(payload: FormData) {
  return request<ConfirmPaymentResponse>('/api/finance/payments/confirm/', {
    method: 'POST',
    body: payload,
  });
}
