import type { AuditActivityRecord } from '../../api/activity.ts';

const ACTION_LABELS: Record<string, string> = {
  create: 'Created',
  update: 'Updated',
  delete: 'Deleted',
  view: 'Viewed',
  approve: 'Approved',
  reject: 'Rejected',
  return: 'Returned',
  login: 'Signed in',
  logout: 'Signed out',
  configure: 'Configured',
  other: 'Other',
};

export const AUDIT_ACTIONS = Object.entries(ACTION_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export function actionLabel(record: Pick<AuditActivityRecord, 'action'>): string {
  return ACTION_LABELS[record.action] ?? record.action;
}

/** "unit_price" → "Unit price". */
export function fieldLabel(field: string): string {
  const words = field.replace(/[_-]+/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : field;
}

const shown = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

export interface FieldChange {
  field: string;
  before: string;
  after: string;
}

/**
 * Field-level changes from an audit entry. Updates are recorded as `{field: {from, to}}`;
 * creates record a snapshot of the new values only, so `before` is empty for those.
 */
export function fieldChanges(
  record: Pick<AuditActivityRecord, 'changes' | 'action'>,
): FieldChange[] {
  const changes = record.changes;
  if (!changes || typeof changes !== 'object') return [];
  return Object.entries(changes).map(([field, value]) => {
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      ('from' in value || 'to' in value)
    ) {
      const pair = value as { from?: unknown; to?: unknown };
      return { field: fieldLabel(field), before: shown(pair.from), after: shown(pair.to) };
    }
    return record.action === 'delete'
      ? { field: fieldLabel(field), before: shown(value), after: '—' }
      : { field: fieldLabel(field), before: '—', after: shown(value) };
  });
}

/** One-line summary for the table: the first change, or the details text. */
export function changeSummary(record: AuditActivityRecord): string {
  const [first, ...rest] = record.action === 'update' ? fieldChanges(record) : [];
  if (first) {
    const more = rest.length ? ` (+${rest.length} more)` : '';
    return `${first.field} ${first.before} → ${first.after}${more}`;
  }
  return record.details || '—';
}

export function deviceSummary(
  record: Pick<AuditActivityRecord, 'ip_address' | 'user_agent'>,
): string {
  const agent = record.user_agent ?? '';
  const browser = /Edg\//.test(agent)
    ? 'Edge'
    : /Chrome\//.test(agent)
      ? 'Chrome'
      : /Firefox\//.test(agent)
        ? 'Firefox'
        : /Safari\//.test(agent)
          ? 'Safari'
          : '';
  const system = /Windows/.test(agent)
    ? 'Windows'
    : /Android/.test(agent)
      ? 'Android'
      : /iPhone|iPad/.test(agent)
        ? 'iOS'
        : /Mac OS/.test(agent)
          ? 'macOS'
          : /Linux/.test(agent)
            ? 'Linux'
            : '';
  const device = [browser, system].filter(Boolean).join(', ');
  return [record.ip_address, device].filter(Boolean).join(' · ') || '—';
}

/** Badge tone for an audit action: approvals green, edits amber, removals and rejections red. */
export function actionTone(action: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (action === 'approve') return 'success';
  if (action === 'update' || action === 'configure' || action === 'return') return 'warning';
  if (action === 'delete' || action === 'reject') return 'danger';
  if (action === 'create') return 'info';
  return 'neutral';
}
