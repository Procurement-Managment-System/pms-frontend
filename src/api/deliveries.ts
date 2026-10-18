import { request } from './client';

export type DeliveryVerificationStatus = 'PENDING' | 'CONFIRMED' | 'PROBLEM_REPORTED';

export interface DeliveryRecord {
  id: number;
  requisition: number;
  requisition_title: string;
  requisition_status: string;
  reference: string;
  delivered_at: string;
  received_by: string;
  items: {
    id: number;
    item_name: string;
    quantity: number;
    notes: string;
  }[];
  verification_status: DeliveryVerificationStatus;
  problem_report: string;
  verified_at: string | null;
}

export const deliveriesApi = {
  get: (id: number, signal?: AbortSignal) =>
    request<DeliveryRecord>(`/api/deliveries/${id}/`, { signal }),
  confirm: (id: number) =>
    request<DeliveryRecord>(`/api/deliveries/${id}/confirm/`, { method: 'POST' }),
  reportProblem: (id: number, reason: string) =>
    request<DeliveryRecord>(`/api/deliveries/${id}/report-problem/`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
};
