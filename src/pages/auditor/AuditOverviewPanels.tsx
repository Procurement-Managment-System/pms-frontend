import { LuNotebookPen } from 'react-icons/lu';
import { activityApi, type AuditActivityRecord } from '../../api/activity.ts';
import { auditorApi, type AuditFinding } from '../../api/audit/auditor.ts';
import { Badge, DashboardPanel, PanelLink } from '../../design-system/index.ts';
import { DataTable } from '../../components/data/index.ts';
import { formatDateTime } from '../../lib/format/index.ts';
import { severityLabel, severityTone, useAuditResource } from './auditorHelpers.ts';
import { actionTone, actionLabel } from './auditTrailFormat.ts';

/** The latest audit-trail events, from the shared audit log. */
export function RecentAuditTrail({ navigate }: { navigate: (page: string) => void }) {
  const trail = useAuditResource(
    (signal) => activityApi.auditLogs({ page: 1, page_size: 4 }, signal),
    [],
    'the audit trail',
  );
  return (
    <DashboardPanel
      title="Recent audit trail"
      action={<PanelLink onClick={() => navigate('Audit trail')} />}
    >
      <DataTable<AuditActivityRecord>
        framed={false}
        label="Recent audit trail"
        rows={trail.data?.results ?? []}
        rowKey={(row) => row.id}
        loading={trail.loading}
        error={trail.error}
        onRetry={trail.reload}
        empty={{ title: 'No recorded activity yet.' }}
        minWidthClass="min-w-[560px]"
        columns={[
          {
            key: 'time',
            header: 'Time',
            cell: (row) => formatDateTime(row.created_at),
            className: 'whitespace-nowrap text-muted',
          },
          {
            key: 'user',
            header: 'User',
            cell: (row) => (
              <>
                <strong>{row.actor_name || 'System'}</strong>
                {row.actor_role && <span className="auditor-sub">{row.actor_role}</span>}
              </>
            ),
          },
          {
            key: 'action',
            header: 'Action',
            cell: (row) => <Badge tone={actionTone(row.action)}>{actionLabel(row)}</Badge>,
          },
          { key: 'record', header: 'Record', cell: (row) => row.object_repr || '—' },
        ]}
      />
    </DashboardPanel>
  );
}

/** The latest audit findings. */
export function RecentFindings({ navigate }: { navigate: (page: string) => void }) {
  const findings = useAuditResource(
    (signal) => auditorApi.findings({ page: 1, page_size: 4 }, signal),
    [],
    'audit findings',
  );
  return (
    <DashboardPanel
      title="Recent findings"
      action={<PanelLink onClick={() => navigate('Audit findings')} />}
    >
      {findings.error ? (
        <p className="auditor-empty">{findings.error}</p>
      ) : findings.data?.results.length ? (
        <div className="auditor-list">
          {findings.data.results.map((finding: AuditFinding) => (
            <div key={finding.id} className="auditor-list-row">
              <span
                className={`auditor-icon ${finding.risk === 'high' ? 'auditor-icon--danger' : finding.risk === 'medium' ? 'auditor-icon--warning' : ''}`}
              >
                <LuNotebookPen aria-hidden="true" />
              </span>
              <span>
                <strong>{finding.title}</strong>
                <small>{finding.reference}</small>
              </span>
              <Badge tone={severityTone(finding.risk)}>{severityLabel(finding.risk)}</Badge>
            </div>
          ))}
        </div>
      ) : (
        <p className="auditor-empty">
          {findings.loading ? 'Loading findings…' : 'No findings recorded yet.'}
        </p>
      )}
    </DashboardPanel>
  );
}
