import { request } from '../../../api/client';

export type DeliveryVerificationStatus = 'pending' | 'confirmed' | 'disputed';

export interface DeliveryRecord {
  id: number;
  requisition: number;
  requisition_title: string;
  requisition_status: string;
  requisition_status_display: string;
  recorded_by: number;
  delivered_at: string;
  notes: string;
  verification: DeliveryVerificationStatus;
  verification_display: string;
  problem_report: string;
  verified_at: string | null;
  verified_by: number | null;
}

export const deliveriesApi = {
  getForRequisition: (requisitionId: number, signal?: AbortSignal) =>
    request<DeliveryRecord>(`/api/requisitions/${requisitionId}/delivery/`, { signal }),
  confirm: (requisitionId: number) =>
    request<DeliveryRecord>(`/api/requisitions/${requisitionId}/delivery/confirm/`, {
      method: 'POST',
    }),
  reportProblem: (requisitionId: number, problem: string) =>
    request<DeliveryRecord>(`/api/requisitions/${requisitionId}/delivery/report/`, {
      method: 'POST',
      body: JSON.stringify({ problem }),
    }),
};
