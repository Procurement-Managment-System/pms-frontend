import { todayInKampala } from '../../lib/format/index.ts';
import { request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import { adminConfigurationApi, type AdminWorkspaceRecord } from '../settings/systemSettings.ts';

const RETENTION_TAB = 'Archive & retention';

export function retentionYearsFromRecord(record: AdminWorkspaceRecord) {
  const configuredYears = Number(record.details?.retention_years);
  if (Number.isFinite(configuredYears) && configuredYears > 0) return configuredYears;

  const period = record.value.match(/(\d+(?:\.\d+)?)\s*(days?|weeks?|months?|years?)/i)
    || record.name.match(/(\d+(?:\.\d+)?)\s*(days?|weeks?|months?|years?)/i);
  if (period) {
    const amount = Number(period[1]);
    const unit = period[2].toLowerCase();
    if (unit.startsWith('year')) return amount;
    if (unit.startsWith('month')) return amount / 12;
    if (unit.startsWith('week')) return amount / (365 / 7);
    return amount / 365;
  }

  return 0;
}

function mapRetentionRule(record: AdminWorkspaceRecord): RetentionPolicy {
  const settingId = Number(record.id.split(':')[1]);
  const recordType = String(record.details?.record_type || 'requisitions.requisition');
  const years = retentionYearsFromRecord(record);
  const labels: Record<string, string> = {
    'requisitions.requisition': 'Requisitions and linked procurement documents',
    'suppliers.supplier': 'Supplier records',
    'contracts.contract': 'Contracts',
    'catalogue.cataloguesubmission': 'Catalogue submissions',
    'configuration.budgetsubmission': 'Budget submissions',
    'configuration.documenttemplatefile': 'Document templates',
    'audit.auditfinding': 'Closed audit records',
    'stores.deliverydiscrepancy': 'Resolved delivery records',
  };
  return {
    id: Number.isSafeInteger(settingId) ? settingId : 0,
    name: record.name,
    record_type: recordType,
    record_type_display: labels[recordType] || record.name,
    retention_years: years,
    is_active: record.status !== 'Inactive',
    description: record.value,
  };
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
  age_days?: number | null;
  retention_years?: number | null;
  last_activity_at?: string | null;
  eligible_on?: string | null;
}

export interface RetentionPolicy {
  id: number;
  name?: string;
  record_type: string;
  record_type_display: string;
  retention_years?: number;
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
  documents(params: { archived?: boolean; include_blocked?: boolean; record_type?: string; search?: string }, signal?: AbortSignal) {
    return request<ArchivedDocument[]>(queryPath('/api/archive/documents/', params), { signal });
  },
  archiveDocument(id: number, reason: string) {
    return request(`/api/archive/documents/${id}/archive/`, { method: 'POST', body: JSON.stringify({ reason }) });
  },
  restoreDocument(id: number) {
    return request(`/api/archive/documents/${id}/restore/`, { method: 'POST' });
  },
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
  async createPolicy(retention_years: number) {
    const record: AdminWorkspaceRecord = {
      id: crypto.randomUUID(),
      name: 'Requisitions and linked documents',
      scope: 'All schools',
      owner: 'System Administrator',
      value: `Retain requisitions for ${retention_years} ${retention_years === 1 ? 'year' : 'years'} after last activity.`,
      status: 'Active',
      details: { record_type: 'requisitions.requisition', retention_years },
    };
    await saveWorkspaceRule(record, 'Configure requisition retention period');
    return mapRetentionRule(record);
  },
  async updatePolicy(id: number, changes: Partial<Pick<RetentionPolicy, 'is_active' | 'retention_years' | 'description'>>) {
    const workspace = await adminConfigurationApi.loadWorkspace();
    const record = (workspace.records[RETENTION_TAB] || []).find((item) => Number(item.id.split(':')[1]) === id);
    if (!record) throw new Error('This retention rule is no longer available. Refresh the page.');
    const next: AdminWorkspaceRecord = {
      ...record,
      status: changes.is_active === undefined ? record.status : changes.is_active ? 'Active' : 'Inactive',
      value: changes.description ?? (changes.retention_years === undefined
        ? record.value
        : `Retain ${record.name} for ${changes.retention_years} ${changes.retention_years === 1 ? 'year' : 'years'} after last activity.`),
      details: {
        ...record.details,
        ...(changes.retention_years === undefined ? {} : {
          retention_years: changes.retention_years,
        }),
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

export interface ArchivedDocument {
  id: number;
  record_type: string;
  record_type_display: string;
  title: string;
  owner: string;
  original_name: string;
  archived_at: string | null;
  archived_by: number | null;
  archive_reason: string;
  eligible: boolean;
  reasons: string[];
  retention_years: string | number | null;
  age_days: number | null;
  eligible_on: string | null;
  last_activity_at: string | null;
  is_archived: boolean;
}
