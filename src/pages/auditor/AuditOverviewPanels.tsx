import { LuNotebookPen } from 'react-icons/lu';
import type { AuditActivityRecord } from '../../api/activity.ts';
import {
  auditorApi,
  humanizeCode,
  type AuditCount,
  type AuditFinding,
  type AuditRecentPayment,
} from '../../api/audit/auditor.ts';
import { Badge, DashboardPanel, PanelLink } from '../../design-system/index.ts';
import { DataTable } from '../../components/data/index.ts';
import { formatAmount, formatDate, formatDateTime } from '../../lib/format/index.ts';
import {
  formatCount,
  severityLabel,
  severityTone,
  statusTone,
  useAuditResource,
} from './auditorHelpers.ts';
import { actionTone, actionLabel } from './auditTrailFormat.ts';

/** The latest audit-trail events, as sent with the audit overview. */
export function RecentAuditTrail({
  rows,
  loading,
  navigate,
}: {
  rows: AuditActivityRecord[];
  loading: boolean;
  navigate: (page: string) => void;
}) {
  return (
    <DashboardPanel
      title="Recent audit trail"
      action={<PanelLink onClick={() => navigate('Audit trail')} />}
    >
      <DataTable<AuditActivityRecord>
        framed={false}
        label="Recent audit trail"
        rows={rows}
        rowKey={(row) => row.id}
        loading={loading}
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

export /** Horizontal bars for a breakdown such as requisitions by status. */
function CountBars({
  items,
  tone,
  empty,
}: {
  items: AuditCount[];
  tone?: 'danger';
  empty: string;
}) {
  if (!items.length) return <p className="auditor-empty">{empty}</p>;
  const largest = Math.max(1, ...items.map((item) => item.count));
  return (
    <ul className="m-0 list-none p-0">
      {items.map((item) => (
        <li key={item.key} className="auditor-meter">
          <div className="auditor-meter__top">
            <span>{item.label}</span>
            <strong>{formatCount(item.count)}</strong>
          </div>
          <div className={`auditor-bar ${tone ? `auditor-bar--${tone}` : ''}`}>
            <i style={{ width: `${Math.round((item.count / largest) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const money = (payment: AuditRecentPayment) =>
  payment.amount == null ? '—' : `${payment.currency ?? 'UGX'} ${formatAmount(payment.amount)}`;

/** The latest payments recorded, as sent with the audit overview. */
export function RecentPayments({
  rows,
  loading,
  navigate,
}: {
  rows: AuditRecentPayment[];
  loading: boolean;
  navigate: (page: string) => void;
}) {
  return (
    <DashboardPanel
      title="Recent payments"
      action={
        <PanelLink onClick={() => navigate('Financial records')}>Financial records</PanelLink>
      }
    >
      <DataTable<AuditRecentPayment>
        framed={false}
        label="Recent payments"
        rows={rows}
        rowKey={(row) => row.id}
        loading={loading}
        empty={{ title: 'No payments recorded yet.' }}
        minWidthClass="min-w-[560px]"
        columns={[
          {
            key: 'date',
            header: 'Paid on',
            cell: (row) => formatDate(row.payment_date),
            className: 'whitespace-nowrap',
          },
          {
            key: 'reference',
            header: 'Reference',
            cell: (row) => (
              <>
                <strong>{row.transaction_reference || `Payment ${row.id}`}</strong>
                {row.requisition_id != null && (
                  <span className="auditor-sub">Requisition {row.requisition_id}</span>
                )}
              </>
            ),
          },
          {
            key: 'amount',
            header: 'Amount',
            align: 'end',
            cell: (row) => money(row),
            className: 'whitespace-nowrap tabular-nums',
          },
          {
            key: 'status',
            header: 'Status',
            cell: (row) => <Badge tone={statusTone(row.status)}>{humanizeCode(row.status)}</Badge>,
          },
        ]}
      />
    </DashboardPanel>
  );
}
