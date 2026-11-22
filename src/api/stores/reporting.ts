import { download, request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import type { StoresPage } from './receiving.ts';

export type SageStatus = 'PENDING' | 'IN_PROGRESS' | 'SYNCED' | 'FAILED';
export interface SageRecord {
  id: number;
  receipt: number;
  receipt_number: string;
  status: SageStatus;
  attempts: number;
  last_message: string;
  last_error: string;
  external_reference: string;
  last_attempt_at: string | null;
}
export interface SageDetail extends SageRecord { payload: Record<string, unknown> }

type ConsumptionQuantity = { quantity: number; value: string };
export interface ConsumptionReport {
  period: { date_from: string; date_to: string };
  total: ConsumptionQuantity;
  by_department: (ConsumptionQuantity & { department_id: number; department: string })[];
  by_item: (ConsumptionQuantity & { stock_item: number; item_name: string; unit: string })[];
}
export type ConsumptionFilters = Partial<Record<'date_from' | 'date_to' | 'department' | 'stock_item', string>>;

export const storesReportingApi = {
  sageQueue: (signal?: AbortSignal) => listRecords<SageRecord>('/api/stores/sage-sync/', signal),
  sageCount: (status: SageStatus, signal?: AbortSignal) => request<StoresPage<SageRecord>>(
    `/api/stores/sage-sync/?status=${status}&page=1`, { signal },
  ),
  sageDetail: (id: number) => request<SageDetail>(`/api/stores/sage-sync/${id}/`),
  exportSage: (format: 'csv' | 'json', status: SageStatus) =>
    download(`/api/stores/sage-sync/export/?format=${format}&status=${status}`, `sage-${status.toLowerCase()}.${format}`),
  markSynced: (id: number, external_reference: string, note: string) => request<SageDetail>(
    `/api/stores/sage-sync/${id}/mark-synced/`, { method: 'POST', body: JSON.stringify({ external_reference, note }) },
  ),
  retrySage: (receipt: number) =>
    request<SageDetail>(`/api/stores/receipts/${receipt}/sage/retry/`, { method: 'POST' }),
  consumption: (filters: ConsumptionFilters) => request<ConsumptionReport>(
    `/api/stores/reports/consumption/?${new URLSearchParams(filters)}`,
  ),
};
