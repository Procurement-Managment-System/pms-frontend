import { request } from '../client.ts';

export interface SystemParameterRecord {
  id: string;
  key: string;
  label: string;
  value: string;
  valueType: 'string' | 'integer' | 'decimal' | 'boolean' | 'json';
  group: string;
  description: string;
  isEditable: boolean;
  isSecret: boolean;
}

export interface AlertTemplateRecord {
  id: string;
  name: string;
  event: string;
  channel: string;
  subject: string;
  body: string;
  active: boolean;
}

export type FinancialPeriodKind = 'financial_year' | 'budget_period';
export type FinancialPeriodStatus = 'active' | 'closed' | 'upcoming';

export interface FinancialPeriodRecord {
  id: string;
  name: string;
  code: string;
  kind: FinancialPeriodKind;
  parentId: string | null;
  startDate: string;
  endDate: string;
  isClosed: boolean;
  status: FinancialPeriodStatus;
  termCount: number | null;
}

export interface Page<T> { count?: number; next: string | null; previous?: string | null; results: T[] }
interface ApiSystemSetting {
  id: number | string; key: string; label: string; value: string; value_type: SystemParameterRecord['valueType']; group: string;
  description: string; is_editable: boolean; is_secret: boolean;
}
interface ApiAlertTemplate {
  id: number | string; name: string; event: string; event_display?: string; channel: string;
  subject_template: string; body_template: string; is_active: boolean;
}

export interface ApiFinancialPeriod {
  id: number | string;
  name: string;
  code: string;
  kind: FinancialPeriodKind;
  parent: number | string | null;
  start_date: string;
  end_date: string;
  is_closed: boolean;
  status: FinancialPeriodStatus;
  term_count: number | null;
}

export function mapFinancialPeriod(item: ApiFinancialPeriod): FinancialPeriodRecord {
  return {
    id: String(item.id),
    name: item.name,
    code: item.code,
    kind: item.kind,
    parentId: item.parent == null ? null : String(item.parent),
    startDate: item.start_date,
    endDate: item.end_date,
    isClosed: item.is_closed,
    status: item.status,
    termCount: item.term_count,
  };
}

export function buildFinancialPeriodQuery(filters: {
  page?: number;
  search?: string;
  year?: string;
  status?: string;
  kind?: string;
}) {
  const params = new URLSearchParams();
  params.set('page', String(filters.page ?? 1));
  for (const key of ['search', 'year', 'status', 'kind'] as const) {
    const value = filters[key]?.trim();
    if (value) params.set(key, value);
  }
  return `?${params.toString()}`;
}

async function loadAll<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const all: T[] = [];
  let page = 1;
  let next = true;
  while (next) {
    const response = await request<Page<T>>(`${path}?page=${page}`, { signal });
    all.push(...response.results);
    next = Boolean(response.next);
    page += 1;
  }
  return all;
}

function mapParameter(item: ApiSystemSetting): SystemParameterRecord {
  return { id: String(item.id), key: item.key, label: item.label, value: item.value, valueType: item.value_type, group: item.group, description: item.description, isEditable: item.is_editable, isSecret: item.is_secret };
}

function mapTemplate(item: ApiAlertTemplate): AlertTemplateRecord {
  return { id: String(item.id), name: item.name, event: item.event, channel: item.channel, subject: item.subject_template, body: item.body_template, active: item.is_active };
}

export const systemSettingsApi = {
  async listFinancialPeriods(filters: {
    page: number;
    search?: string;
    year?: string;
    status?: string;
    kind?: string;
    signal?: AbortSignal;
  }) {
    const { signal, ...query } = filters;
    const response = await request<Page<ApiFinancialPeriod>>(
      `/api/financial-periods/${buildFinancialPeriodQuery(query)}`,
      { signal },
    );
    return {
      count: response.count ?? response.results.length,
      next: response.next,
      previous: response.previous ?? null,
      results: response.results.map(mapFinancialPeriod),
    };
  },
  async loadFinancialYears(signal?: AbortSignal) {
    const years: FinancialPeriodRecord[] = [];
    for (let page = 1; ; page += 1) {
      const response = await request<Page<ApiFinancialPeriod>>(
        `/api/financial-periods/${buildFinancialPeriodQuery({ page, kind: 'financial_year' })}`,
        { signal },
      );
      years.push(...response.results.map(mapFinancialPeriod));
      if (!response.next) return years;
    }
  },
  async saveFinancialPeriod(item: Omit<FinancialPeriodRecord, 'id' | 'status' | 'termCount'> & { id?: string }, exists: boolean) {
    const path = exists ? `/api/financial-periods/${encodeURIComponent(item.id ?? '')}/` : '/api/financial-periods/';
    const saved = await request<ApiFinancialPeriod>(path, {
      method: exists ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: item.name,
        code: item.code,
        kind: item.kind,
        parent: item.parentId,
        start_date: item.startDate,
        end_date: item.endDate,
      }),
    });
    return mapFinancialPeriod(saved);
  },
  deleteFinancialPeriod(id: string) {
    return request<void>(`/api/financial-periods/${encodeURIComponent(id)}/`, { method: 'DELETE' });
  },
  async loadParameters(signal?: AbortSignal) {
    return (await loadAll<ApiSystemSetting>('/api/system-settings/', signal)).map(mapParameter);
  },
  async saveParameter(item: Omit<SystemParameterRecord, 'isEditable' | 'isSecret'>, exists: boolean) {
    const path = exists ? `/api/system-settings/${encodeURIComponent(item.id)}/` : '/api/system-settings/';
    const saved = await request<ApiSystemSetting>(path, {
      method: exists ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: item.key, label: item.label, value: item.value, value_type: item.valueType, group: item.group, description: item.description, is_editable: true, is_secret: false }),
    });
    return mapParameter(saved);
  },
  async loadTemplates(signal?: AbortSignal) {
    return (await loadAll<ApiAlertTemplate>('/api/notification-templates/', signal)).map(mapTemplate);
  },
  async saveTemplate(item: AlertTemplateRecord, exists: boolean) {
    const path = exists ? `/api/notification-templates/${encodeURIComponent(item.id)}/` : '/api/notification-templates/';
    const saved = await request<ApiAlertTemplate>(path, {
      method: exists ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: item.name, event: item.event, channel: item.channel, subject_template: item.subject, body_template: item.body, is_active: item.active }),
    });
    return mapTemplate(saved);
  },
};
