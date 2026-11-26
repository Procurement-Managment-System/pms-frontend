import { request } from './client.ts';

export interface AuditActivityRecord {
  id: number;
  actor: number | null;
  actor_name: string | null;
  /** Not present in the current Django serializer; populated when the backend contract adds it. */
  actor_role?: string | null;
  action: string;
  module: string;
  object_type?: string;
  object_id?: string;
  object_repr: string;
  details: string;
  changes?: Record<string, unknown>;
  status: string;
  ip_address?: string | null;
  user_agent?: string;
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

export interface AuditLogFilters {
  page?: number;
  page_size?: number;
  module?: string;
  action?: string;
  actor?: string;
  object_type?: string;
  object_id?: string;
  search?: string;
  date_from?: string;
  date_to?: string;
}

function auditLogQuery(params: AuditLogFilters, includePage: boolean) {
  const query = new URLSearchParams();
  if (includePage) {
    query.set('page', String(params.page ?? 1));
    query.set('page_size', String(params.page_size ?? 20));
  }
  Object.entries(params).forEach(([key, value]) => {
    if (key !== 'page' && key !== 'page_size' && value) query.set(key, String(value));
  });
  return query;
}

export const activityApi = {
  auditLogs(params: AuditLogFilters & { page: number }, signal?: AbortSignal) {
    const query = auditLogQuery(params, true);
    return request<AuditActivityPage>(`/api/audit-logs/?${query}`, { signal });
  },

  async auditLogsAll(params: AuditLogFilters, signal?: AbortSignal) {
    const records: AuditActivityRecord[] = [];
    let next: string | null = `/api/audit-logs/?${auditLogQuery({ ...params, page: 1, page_size: 100 }, true)}`;
    while (next) {
      const responsePage: AuditActivityPage = await request<AuditActivityPage>(next, { signal });
      records.push(...responsePage.results);
      if (!responsePage.next) break;
      const url: URL = new URL(responsePage.next, window.location.origin);
      next = `${url.pathname}${url.search}`;
    }
    return records;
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

export type FinanceAuditFilters = Omit<AuditLogFilters, 'page_size'> & {
  requisition_reference?: string;
};

export type FinanceAuditDetail = AuditActivityRecord & {
  requisition: { reference: string; title: string; department: string | null; status: string } | null;
};

export const financeAuditApi = {
  list(params: FinanceAuditFilters, signal?: AbortSignal) {
    const query = auditLogQuery(params, false);
    if (params.page) query.set('page', String(params.page));
    return request<AuditActivityPage>(`/api/finance/audit-logs/?${query}`, { signal });
  },
  async all(filters: FinanceAuditFilters, signal?: AbortSignal) {
    const results: AuditActivityRecord[] = [];
    for (let page = 1; ; page += 1) {
      const response = await financeAuditApi.list({ ...filters, page }, signal);
      results.push(...response.results);
      if (!response.next) return results;
    }
  },
  detail(id: number, signal?: AbortSignal) {
    return request<FinanceAuditDetail>(`/api/finance/audit-logs/${id}/`, { signal });
  },
};
