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

interface Page<T> {
  next: string | null;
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

export interface AdminWorkspaceRecord {
  id: string;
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
