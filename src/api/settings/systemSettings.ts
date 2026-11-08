import { request, download } from '../client.ts';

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

export interface CatalogueItem {
  id: number | string;
  name: string;
  code: string;
  description: string;
  type: 'goods' | 'services';
  type_display: string;
  category: string;
  is_active: boolean;
}

export interface CatalogueItemPayload {
  name: string;
  code: string;
  description: string;
  type: 'goods' | 'services';
  category: string;
  is_active: boolean;
}

export interface Page<T> {
  count?: number;
  next: string | null;
  previous?: string | null;
  results: T[];
}
interface ApiSystemSetting {
  id: number | string;
  key: string;
  label: string;
  value: string;
  value_type: SystemParameterRecord['valueType'];
  group: string;
  description: string;
  is_editable: boolean;
  is_secret: boolean;
}
interface ApiAlertTemplate {
  id: number | string;
  name: string;
  event: string;
  event_display?: string;
  channel: string;
  subject_template: string;
  body_template: string;
  is_active: boolean;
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
  return {
    id: String(item.id),
    key: item.key,
    label: item.label,
    value: item.value,
    valueType: item.value_type,
    group: item.group,
    description: item.description,
    isEditable: item.is_editable,
    isSecret: item.is_secret,
  };
}

function mapTemplate(item: ApiAlertTemplate): AlertTemplateRecord {
  return {
    id: String(item.id),
    name: item.name,
    event: item.event,
    channel: item.channel,
    subject: item.subject_template,
    body: item.body_template,
    active: item.is_active,
  };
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
  async saveFinancialPeriod(
    item: Omit<FinancialPeriodRecord, 'id' | 'status' | 'termCount'> & { id?: string },
    exists: boolean,
  ) {
    const path = exists
      ? `/api/financial-periods/${encodeURIComponent(item.id ?? '')}/`
      : '/api/financial-periods/';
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
  async saveParameter(
    item: Omit<SystemParameterRecord, 'isEditable' | 'isSecret'>,
    exists: boolean,
  ) {
    const path = exists
      ? `/api/system-settings/${encodeURIComponent(item.id)}/`
      : '/api/system-settings/';
    const saved = await request<ApiSystemSetting>(path, {
      method: exists ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: item.key,
        label: item.label,
        value: item.value,
        value_type: item.valueType,
        group: item.group,
        description: item.description,
        is_editable: true,
        is_secret: false,
      }),
    });
    return mapParameter(saved);
  },
  async loadTemplates(signal?: AbortSignal) {
    return (await loadAll<ApiAlertTemplate>('/api/notification-templates/', signal)).map(
      mapTemplate,
    );
  },
  async saveTemplate(item: AlertTemplateRecord, exists: boolean) {
    const path = exists
      ? `/api/notification-templates/${encodeURIComponent(item.id)}/`
      : '/api/notification-templates/';
    const saved = await request<ApiAlertTemplate>(path, {
      method: exists ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: item.name,
        event: item.event,
        channel: item.channel,
        subject_template: item.subject,
        body_template: item.body,
        is_active: item.active,
      }),
    });
    return mapTemplate(saved);
  },
};

async function loadCatalogueItems(categoryName: string, isActive: boolean) {
  const items: CatalogueItem[] = [];
  let page = 1;
  let hasNextPage = true;
  while (hasNextPage) {
    const query = new URLSearchParams({
      category: categoryName,
      is_active: String(isActive),
      page: String(page),
    });
    const response = await request<Page<CatalogueItem>>(
      `/api/catalogue/items/?${query.toString()}`,
    );
    items.push(...response.results);
    hasNextPage = Boolean(response.next);
    page += 1;
  }
  return items;
}

export const catalogueItemsApi = {
  async listCatalogueItems(categoryName: string) {
    const [activeItems, inactiveItems] = await Promise.all([
      loadCatalogueItems(categoryName, true),
      loadCatalogueItems(categoryName, false),
    ]);
    return [...activeItems, ...inactiveItems].sort((a, b) => a.name.localeCompare(b.name));
  },
  createCatalogueItem(payload: CatalogueItemPayload) {
    return request<CatalogueItem>('/api/catalogue/items/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateCatalogueItem(id: number | string, payload: CatalogueItemPayload) {
    return request<CatalogueItem>(`/api/catalogue/items/${encodeURIComponent(id)}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};

export interface AdminWorkspaceRecord {
  id: string;
  added_by?: string;
  name: string;
  scope: string;
  owner: string;
  value: string;
  status: string;
  kind?: 'School' | 'Department';
  code?: string;
  budget?: number | null;
  reserved?: number | null;
  spent?: number | null;
  min?: number;
  max?: number | null;
  quotes?: number;
  method?: string;
  deadline?: number;
  details?: Record<string, unknown>;
}

export interface AdminConfigurationChange {
  can_review?: boolean;
  approval_route?: string;
  id: string;
  tab: string;
  record: AdminWorkspaceRecord;
  reason: string;
  effective: string;
  status: 'Draft' | 'Pending review' | 'Approved' | 'Rejected';
  proposed_by: number | null;
  reviewed_by: number | null;
  proposed_by_name: string;
  reviewed_by_name: string;
  review_note: string;
}

export interface AdminWorkspace {
  current_user_name?: string;
  today?: string;
  records: Record<string, AdminWorkspaceRecord[]>;
  schools: {
    id: string;
    record_id: string;
    code: string;
    name: string;
    address: string;
    departments: { id: string; name: string; head: string; centres: string[] }[];
  }[];
  changes: AdminConfigurationChange[];
  financial_year: { id: number; name: string; is_closed: boolean } | null;
  summary: {
    organisational_units: number;
    allocation: string;
    drafts: number;
    pending_review: number;
  };
  users: { id: number; name: string }[];
  approval_levels: { id: number; name: string; role: string }[];
  notification_events: { id: string; name: string }[];
  audit: {
    id: string;
    action: string;
    name: string;
    details: string;
    actor: string;
    date: string;
  }[];
  current_user_id: number | null;
  open_access: boolean;
}

export interface RouteSimulationResult {
  blocked: boolean;
  reason: string;
  steps: string[];
  policy?: string;
  route?: string;
}

export const adminConfigurationApi = {
  templateFields() {
    return request<{ fields: Record<string, string> }>('/api/configuration/document-templates/');
  },
  saveTemplate(
    proposal: { record: AdminWorkspaceRecord; reason: string; effective: string },
    file: File | null,
  ) {
    const body = new FormData();
    body.set('proposal', JSON.stringify(proposal));
    if (file) body.set('file', file);
    return request<AdminConfigurationChange>('/api/configuration/document-templates/', {
      method: 'POST',
      body,
    });
  },
  downloadTemplate(id: number, filename: string) {
    return download(`/api/configuration/document-templates/${id}/download/`, filename);
  },
  templateSources() {
    return request<{ id: number; name: string }[]>(
      '/api/configuration/document-templates/generate/',
    );
  },
  generateDocument(order: number, document_type: string) {
    return request<Blob>(
      '/api/configuration/document-templates/generate/',
      { method: 'POST', body: JSON.stringify({ order, document_type }) },
      false,
      'blob',
    );
  },
  loadNotificationTests(signal?: AbortSignal) {
    return request<{ id: string; subject: string; body: string }[]>(
      '/api/configuration/notification-preview/',
      { signal },
    );
  },
  previewNotification(
    subject: string,
    body: string,
    context: Record<string, string>,
    send = false,
  ) {
    return request<{ id?: string; subject: string; body: string; missing: string[] }>(
      '/api/configuration/notification-preview/',
      { method: 'POST', body: JSON.stringify({ subject, body, context, send }) },
    );
  },
  loadWorkspace(financialYear?: number, signal?: AbortSignal) {
    const query = financialYear ? `?financial_year=${financialYear}` : '';
    return request<AdminWorkspace>(`/api/configuration/workspace/${query}`, { signal });
  },
  previewCode(kind: string) {
    return request<{ code: string }>(`/api/configuration/codes/?kind=${encodeURIComponent(kind)}`);
  },
  reserveCode(kind: string) {
    return request<{ code: string }>('/api/configuration/codes/', {
      method: 'POST',
      body: JSON.stringify({ kind }),
    });
  },
  saveChange(
    change: { tab: string; record: AdminWorkspaceRecord; reason: string; effective: string },
    id?: string,
  ) {
    return request<AdminConfigurationChange>(
      id ? `/api/configuration/changes/${id}/` : '/api/configuration/changes/',
      {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(change),
      },
    );
  },
  reviewChange(id: string, action: 'submit' | 'approve' | 'reject', note = '') {
    return request<AdminConfigurationChange>(`/api/configuration/changes/${id}/review/`, {
      method: 'POST',
      body: JSON.stringify({ action, note }),
    });
  },
  discardChange(id: string) {
    return request<void>(`/api/configuration/changes/${id}/`, { method: 'DELETE' });
  },
  simulate(scenario: {
    amount: number;
    available?: number;
    scope: string;
    eligible: boolean;
    emergency: boolean;
    requisition_type: string;
    cost_center_id?: number;
    financial_year_id?: number;
  }) {
    return request<RouteSimulationResult>('/api/configuration/simulate/', {
      method: 'POST',
      body: JSON.stringify(scenario),
    });
  },
};
