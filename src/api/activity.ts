import { request } from './client.ts';

export interface AuditActivityRecord {
  id: number;
  actor: number | null;
  actor_name: string | null;
  action: string;
  module: string;
  object_repr: string;
  details: string;
  status: string;
  created_at: string;
}

export interface AuditActivityPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: AuditActivityRecord[];
}

export interface SystemActivitySummary {
  available: boolean;
  days: number;
  total: number;
  previous_total: number;
  change_percent: number | null;
  series: { date: string; count: number }[];
}

export const activityApi = {
  auditLogs(params: {
    page: number;
    page_size?: number;
    module?: string;
    action?: string;
    actor?: string;
    search?: string;
    date_from?: string;
    date_to?: string;
  }, signal?: AbortSignal) {
    const query = new URLSearchParams({ page: String(params.page), page_size: String(params.page_size ?? 20) });
    Object.entries(params).forEach(([key, value]) => {
      if (key !== 'page' && value) query.set(key, String(value));
    });
    return request<AuditActivityPage>(`/api/audit-logs/?${query}`, { signal });
  },

  auditLog(id: number, signal?: AbortSignal) {
    return request<AuditActivityRecord>(`/api/audit-logs/${id}/`, { signal });
  },

  systemSummary(signal?: AbortSignal) {
    return request<{ system_activity: SystemActivitySummary }>(
      '/api/admin/dashboard/summary/',
      { signal },
    ).then((response) => response.system_activity);
  },
};
