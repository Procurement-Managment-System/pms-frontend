import { request } from '../../../api/client';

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

interface Page<T> { next: string | null; results: T[] }
interface ApiSystemSetting {
  id: number | string; key: string; label: string; value: string; value_type: SystemParameterRecord['valueType']; group: string;
  description: string; is_editable: boolean; is_secret: boolean;
}
interface ApiAlertTemplate {
  id: number | string; name: string; event: string; event_display?: string; channel: string;
  subject_template: string; body_template: string; is_active: boolean;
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
