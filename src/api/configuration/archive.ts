import { request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import { adminConfigurationApi, type AdminWorkspaceRecord } from '../settings/systemSettings.ts';

const RETENTION_TAB = 'Archive & retention';

function retentionDays(record: AdminWorkspaceRecord) {
  const configured = Number(record.details?.retention_days);
  if (Number.isSafeInteger(configured) && configured > 0) return configured;
  const text = `${record.value} ${record.name}`;
  const match = text.match(/(\d+)\s*(days?|weeks?|months?|years?)/i);
  if (!match) return 0;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  return amount * (unit.startsWith('year') ? 365 : unit.startsWith('month') ? 30 : unit.startsWith('week') ? 7 : 1);
}

function mapRetentionRule(record: AdminWorkspaceRecord): RetentionPolicy {
  const settingId = Number(record.id.split(':')[1]);
  const recordType = String(record.details?.record_type || 'requisitions.requisition');
  const labels: Record<string, string> = {
    'requisitions.requisition': 'Requisitions',
    '*': 'All record types',
  };
  return {
    id: Number.isSafeInteger(settingId) ? settingId : 0,
    record_type: recordType,
    record_type_display: labels[recordType] || record.name,
    retention_days: retentionDays(record),
    is_active: record.status !== 'Inactive',
    description: record.value,
  };
}

function todayInKampala() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' });
}

async function saveWorkspaceRule(record: AdminWorkspaceRecord, reason: string) {
  await adminConfigurationApi.saveChange({
    tab: RETENTION_TAB,
    record,
    reason,
    effective: todayInKampala(),
  });
}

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
    return adminConfigurationApi.loadWorkspace(undefined, signal).then((workspace) =>
      (workspace.records[RETENTION_TAB] || []).map(mapRetentionRule),
    );
  },
  async createPolicy(retention_days: number) {
    const record: AdminWorkspaceRecord = {
      id: crypto.randomUUID(),
      name: 'Requisition retention',
      scope: 'All schools',
      owner: 'System Administrator',
      value: `Retain requisitions for ${retention_days} days after last activity.`,
      status: 'Active',
      details: { record_type: 'requisitions.requisition', retention_days },
    };
    await saveWorkspaceRule(record, 'Configure requisition retention period');
    return mapRetentionRule(record);
  },
  async updatePolicy(id: number, changes: Partial<Pick<RetentionPolicy, 'is_active' | 'retention_days' | 'description'>>) {
    const workspace = await adminConfigurationApi.loadWorkspace();
    const record = (workspace.records[RETENTION_TAB] || []).find((item) => Number(item.id.split(':')[1]) === id);
    if (!record) throw new Error('This retention rule is no longer available. Refresh the page.');
    const next: AdminWorkspaceRecord = {
      ...record,
      status: changes.is_active === undefined ? record.status : changes.is_active ? 'Active' : 'Inactive',
      value: changes.description ?? (changes.retention_days === undefined
        ? record.value
        : `Retain ${record.name} for ${changes.retention_days} days after last activity.`),
      details: {
        ...record.details,
        ...(changes.retention_days === undefined ? {} : { retention_days: changes.retention_days }),
      },
    };
    await saveWorkspaceRule(next, `Update ${record.name} retention rule`);
    return mapRetentionRule(next);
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
