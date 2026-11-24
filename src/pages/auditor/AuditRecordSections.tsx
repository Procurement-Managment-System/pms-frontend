import {
  LuArrowUpRight,
  LuCheck,
  LuCircleCheck,
  LuClipboardCheck,
  LuFileText,
  LuTriangleAlert,
} from 'react-icons/lu';
import { activityApi, type AuditActivityRecord } from '../../api/activity.ts';
import { type AuditRecordDetail, type AuditRecordRef } from '../../api/audit/auditor.ts';
import { DataTable } from '../../components/data/index.ts';
import { Badge, Button, DashboardPanel } from '../../design-system/index.ts';
import { formatDate, formatDateTime } from '../../lib/format/index.ts';
import { formatDuration, statusTone, useAuditResource, TYPE_ICONS } from './auditorHelpers.ts';
import { actionTone, actionLabel, changeSummary } from './auditTrailFormat.ts';

function Lifecycle({ record }: { record: AuditRecordDetail }) {
  const complete =
    record.lifecycle.length > 0 &&
    record.lifecycle.every((step) => step.status === 'completed' || step.status === 'skipped');
  return (
    <DashboardPanel
      title="Procurement lifecycle"
      action={
        complete ? (
          <Badge tone="success" icon={<LuCircleCheck aria-hidden="true" />}>
            All stages complete
          </Badge>
        ) : undefined
      }
    >
      {record.lifecycle.length ? (
        <ol className="auditor-steps m-0 list-none p-0">
          {record.lifecycle.map((step) => (
            <li key={step.stage} className={`auditor-step auditor-step--${step.status}`}>
              <span className="auditor-step__dot" aria-hidden="true">
                {step.status === 'completed' && <LuCheck size={18} strokeWidth={3} />}
              </span>
              <strong>{step.stage}</strong>
              <span>
                {step.status === 'completed'
                  ? formatDate(step.date)
                  : step.status === 'current'
                    ? 'In progress'
                    : step.status === 'skipped'
                      ? 'Not required'
                      : 'Awaiting'}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="auditor-empty">No lifecycle stages were recorded.</p>
      )}
    </DashboardPanel>
  );
}

function LinkedRecords({
  record,
  onOpenRecord,
}: {
  record: AuditRecordDetail;
  onOpenRecord: (ref: Pick<AuditRecordRef, 'type' | 'id'>) => void;
}) {
  return (
    <DashboardPanel title="Linked records">
      {record.linked.length ? (
        <div className="auditor-list">
          {record.linked.map((link) => {
            const Icon = TYPE_ICONS[link.type] ?? LuFileText;
            return (
              <button
                key={`${link.type}-${link.id}`}
                type="button"
                className="auditor-list-row"
                onClick={() => onOpenRecord(link)}
              >
                <span className="auditor-icon">
                  <Icon aria-hidden="true" />
                </span>
                <span>
                  <strong>{link.reference}</strong>
                  <small>{link.label}</small>
                </span>
                <LuArrowUpRight className="text-accent" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      ) : (
        <p className="auditor-empty">No linked records.</p>
      )}
    </DashboardPanel>
  );
}

function ApprovalChecks({ record }: { record: AuditRecordDetail }) {
  return (
    <DashboardPanel title="Approval checks">
      {record.approval_checks.length ? (
        record.approval_checks.map((check) => (
          <div key={check.key} className={`auditor-check auditor-check--${check.result}`}>
            {check.result === 'pass' ? (
              <LuCircleCheck size={18} aria-hidden="true" />
            ) : (
              <LuTriangleAlert size={18} aria-hidden="true" />
            )}
            <div>
              <strong>{check.label}</strong>
              <span className="auditor-sub">{check.detail}</span>
            </div>
          </div>
        ))
      ) : (
        <p className="auditor-empty">No automatic checks apply to this record.</p>
      )}
    </DashboardPanel>
  );
}

export function SummaryTab({
  record,
  onOpenRecord,
}: {
  record: AuditRecordDetail;
  onOpenRecord: (ref: Pick<AuditRecordRef, 'type' | 'id'>) => void;
}) {
  return (
    <>
      <Lifecycle record={record} />
      <div className="auditor-grid auditor-grid--halves">
        <DashboardPanel title="Review status">
          <dl className="auditor-kv">
            <dt>Evidence</dt>
            <dd
              className={
                record.evidence.attached < record.evidence.required
                  ? 'auditor-text-danger'
                  : undefined
              }
            >
              {record.evidence.attached} of {record.evidence.required} required documents
            </dd>
            <dt>Compliance</dt>
            <dd>
              {record.compliance
                ? `${record.compliance.checked} of ${record.compliance.total} requirements checked`
                : 'Not reviewed'}
            </dd>
            <dt>Approvals</dt>
            <dd>{record.approvals.length} recorded</dd>
            <dt>Open exceptions</dt>
            <dd>{record.open_exceptions}</dd>
          </dl>
        </DashboardPanel>
        <LinkedRecords record={record} onOpenRecord={onOpenRecord} />
      </div>
    </>
  );
}

export function ApprovalsTab({
  record,
  onOpenRecord,
}: {
  record: AuditRecordDetail;
  onOpenRecord: (ref: Pick<AuditRecordRef, 'type' | 'id'>) => void;
}) {
  return (
    <>
      <Lifecycle record={record} />
      <DashboardPanel
        title="Approval history"
        description={`${record.approvals.length} ${record.approvals.length === 1 ? 'decision' : 'decisions'}`}
      >
        <DataTable
          framed={false}
          label="Approval history"
          rows={record.approvals}
          rowKey={(row) => row.sequence}
          empty={{ title: 'No approval decisions were recorded.' }}
          minWidthClass="min-w-[900px]"
          columns={[
            {
              key: 'sequence',
              header: '#',
              cell: (row) => <span className="auditor-text-muted">{row.sequence}</span>,
            },
            { key: 'stage', header: 'Stage', cell: (row) => <strong>{row.stage}</strong> },
            {
              key: 'approver',
              header: 'Approver',
              cell: (row) => (
                <>
                  <strong>{row.approver ?? '—'}</strong>
                  {row.approver_role && <span className="auditor-sub">{row.approver_role}</span>}
                </>
              ),
            },
            {
              key: 'decision',
              header: 'Decision',
              cell: (row) => <Badge tone={statusTone(row.decision)}>{row.decision_label}</Badge>,
            },
            {
              key: 'time',
              header: 'Date and time',
              cell: (row) => formatDateTime(row.decided_at),
              className: 'whitespace-nowrap',
            },
            {
              key: 'duration',
              header: 'Time taken',
              cell: (row) => formatDuration(row.duration_seconds),
              className: 'whitespace-nowrap tabular-nums',
            },
            {
              key: 'comment',
              header: 'Comment',
              cell: (row) =>
                row.comment ? (
                  row.comment
                ) : (
                  <span className="inline-flex items-center gap-1 text-warning-text">
                    <LuTriangleAlert aria-hidden="true" /> No comment recorded
                  </span>
                ),
            },
          ]}
        />
      </DashboardPanel>
      <div className="auditor-grid auditor-grid--halves">
        <ApprovalChecks record={record} />
        <LinkedRecords record={record} onOpenRecord={onOpenRecord} />
      </div>
    </>
  );
}

export function ComplianceTab({
  record,
  onOpen,
}: {
  record: AuditRecordDetail;
  onOpen: () => void;
}) {
  return (
    <DashboardPanel title="Compliance review">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="m-0">
          {record.compliance
            ? `${record.compliance.checked} of ${record.compliance.total} requirements have been checked for this record.`
            : 'This record has not been checked against the applicable requirements yet.'}
        </p>
        <Button iconStart={<LuClipboardCheck aria-hidden="true" />} onClick={onOpen}>
          {record.compliance ? 'Continue review' : 'Start review'}
        </Button>
      </div>
    </DashboardPanel>
  );
}

export function RecordTrailTab({ record }: { record: AuditRecordDetail }) {
  const object = record.audit_object;
  const trail = useAuditResource(
    (signal) =>
      object
        ? activityApi.auditLogs(
            {
              page: 1,
              page_size: 50,
              object_type: object.object_type,
              object_id: object.object_id,
            },
            signal,
          )
        : Promise.resolve({ count: 0, next: null, previous: null, results: [] }),
    [object?.object_type, object?.object_id],
    'the audit trail',
  );
  return (
    <DashboardPanel title="Audit trail" description="Actions and changes recorded for this record">
      <DataTable<AuditActivityRecord>
        framed={false}
        label="Record audit trail"
        rows={trail.data?.results ?? []}
        rowKey={(row) => row.id}
        loading={trail.loading}
        error={trail.error}
        onRetry={trail.reload}
        empty={{ title: 'No recorded actions for this record.' }}
        minWidthClass="min-w-[640px]"
        columns={[
          {
            key: 'time',
            header: 'Date and time',
            cell: (row) => formatDateTime(row.created_at),
            className: 'whitespace-nowrap',
          },
          {
            key: 'user',
            header: 'User',
            cell: (row) => <strong>{row.actor_name || 'System'}</strong>,
          },
          {
            key: 'action',
            header: 'Action',
            cell: (row) => <Badge tone={actionTone(row.action)}>{actionLabel(row)}</Badge>,
          },
          { key: 'change', header: 'Change', cell: (row) => changeSummary(row) },
        ]}
      />
    </DashboardPanel>
  );
}
