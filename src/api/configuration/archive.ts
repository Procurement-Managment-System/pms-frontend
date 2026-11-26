import { request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

export interface ArchivedRequisition {
  id: number;
  title: string;
  request_type: string;
  status: string;
  status_display: string;
  requester_name: string | null;
  department_name: string | null;
  payment_status: string;
  payment_status_display: string;
  is_legal_hold: boolean;
  legal_hold_reason: string | null;
  archive_reason: string | null;
  archived_at: string | null;
  archived_by: number | null;
  archived_by_name: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
  eligible?: boolean;
  reasons?: string[];
  retention_days?: number | null;
  age_days?: number | null;
  last_activity_at?: string | null;
  eligible_on?: string | null;
}

export interface RetentionPolicy {
  id: number;
  record_type: string;
  record_type_display: string;
  retention_days: number;
  is_active: boolean;
  description: string;
}

const queryPath = (base: string, params: Record<string, string | boolean | undefined>) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value));
  });
  return `${base}${query.size ? `?${query.toString()}` : ''}`;
};

export const archiveApi = {
  storage(signal?: AbortSignal) {
    return request<{ ready: boolean; separate_disk: boolean }>('/api/archive/storage/', { signal });
  },
  eligible(params: { search?: string; status?: string; include_ineligible?: boolean }, signal?: AbortSignal) {
    return listRecords<ArchivedRequisition>(queryPath('/api/archive/requisitions/eligible/', params), signal);
  },
  archived(params: { search?: string; status?: string; is_legal_hold?: boolean }, signal?: AbortSignal) {
    return listRecords<ArchivedRequisition>(queryPath('/api/archive/requisitions/', params), signal);
  },
  policies(signal?: AbortSignal) {
    return listRecords<RetentionPolicy>('/api/retention-policies/', signal);
  },
  createPolicy(retention_days: number) {
    return request<RetentionPolicy>('/api/retention-policies/', {
      method: 'POST', body: JSON.stringify({ retention_days, is_active: true }),
    });
  },
  updatePolicy(id: number, changes: Partial<Pick<RetentionPolicy, 'is_active' | 'retention_days' | 'description'>>) {
    return request<RetentionPolicy>(`/api/retention-policies/${id}/`, { method: 'PATCH', body: JSON.stringify(changes) });
  },
  detail(id: number, signal?: AbortSignal) {
    return request<ArchivedRequisition>(`/api/archive/requisitions/${id}/`, { signal });
  },
  archive(id: number, reason: string) {
    return request<ArchivedRequisition>(`/api/archive/requisitions/${id}/archive/`, {
      method: 'POST', body: JSON.stringify({ reason }),
    });
  },
  restore(id: number) {
    return request<ArchivedRequisition>(`/api/archive/requisitions/${id}/restore/`, { method: 'POST' });
  },
};
