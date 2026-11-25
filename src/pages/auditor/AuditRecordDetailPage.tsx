import { useState } from 'react';
import type { IconType } from 'react-icons';
import {
  LuBanknote,
  LuCalendar,
  LuClock,
  LuFileText,
  LuFlag,
  LuNotebookPen,
  LuReceipt,
  LuUser,
} from 'react-icons/lu';
import {
  auditorApi,
  recordTypeLabel,
  type AuditCheck,
  type AuditRecordDetail,
  type AuditRecordRef,
} from '../../api/audit/auditor.ts';
import { Badge, Button } from '../../design-system/index.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { AuditNotice, AuditTabs, AuditorFrame } from './auditorShared.tsx';
import { DocumentsTab } from './AuditRecordDocuments.tsx';
import { FinancialTab } from './AuditRecordFinancial.tsx';
import { statusTone, useAuditResource, TYPE_ICONS } from './auditorHelpers.ts';

import { SummaryTab, ApprovalsTab, ChecksTab, RecordTrailTab } from './AuditRecordSections.tsx';
export type RecordTab = 'summary' | 'approvals' | 'checks' | 'financial' | 'documents' | 'trail';

export function AuditRecordDetailPage({
  record: target,
  initialTab = 'summary',
  backLabel = 'Procurement records',
  onBack,
  onOpenRecord,
  onTabChange,
  onFlagException,
  onRecordFinding,
}: {
  record: { type: AuditRecordRef['type']; id: number };
  initialTab?: RecordTab;
  backLabel?: string;
  onBack: () => void;
  onOpenRecord: (record: Pick<AuditRecordRef, 'type' | 'id'>) => void;
  onTabChange?: (tab: RecordTab) => void;
  onFlagException: (record: AuditRecordRef) => void;
  /** Opens a new finding for the record; `failed` prefills it with the failed checks. */
  onRecordFinding: (record: AuditRecordRef, failed: AuditCheck[]) => void;
}) {
  const [tab, setTab] = useState<RecordTab>(initialTab);
  const detail = useAuditResource(
    (signal) => auditorApi.record(target.type, target.id, signal),
    [target.type, target.id],
    'this record',
  );
  const record = detail.data;
  const failedChecks = record?.checks.filter((check) => check.result !== 'pass') ?? [];
  const title = record
    ? `${recordTypeLabel(record.type)} – ${record.reference}`
    : `${recordTypeLabel(target.type)} record`;
  const selectTab = (value: RecordTab) => {
    setTab(value);
    onTabChange?.(value);
  };

  return (
    <AuditorFrame
      title={title}
      back={{ label: backLabel, onClick: onBack }}
      actions={
        record && (
          <>
            <Button
              variant="outline"
              className="border-danger-border text-danger-text"
              iconStart={<LuFlag aria-hidden="true" />}
              onClick={() => onFlagException(record)}
            >
              Flag exception
            </Button>
            <Button
              iconStart={<LuNotebookPen aria-hidden="true" />}
              onClick={() => onRecordFinding(record, [])}
            >
              Record finding
            </Button>
          </>
        )
      }
    >
      {detail.error && (
        <AuditNotice>
          {detail.error}{' '}
          <button type="button" className="auditor-link" onClick={detail.reload}>
            Try again
          </button>
        </AuditNotice>
      )}
      {detail.loading && !record && (
        <p className="auditor-empty" role="status">
          Loading record…
        </p>
      )}
      {record && (
        <>
          <RecordHeader record={record} />
          <AuditTabs<RecordTab>
            label="Record sections"
            value={tab}
            onChange={selectTab}
            items={[
              { value: 'summary', label: 'Summary' },
              { value: 'approvals', label: 'Approval history', count: record.approvals.length },
              { value: 'checks', label: 'Checks', count: failedChecks.length || undefined },
              { value: 'financial', label: 'Financial' },
              { value: 'documents', label: 'Documents', count: record.documents_attached },
              { value: 'trail', label: 'Audit trail' },
            ]}
          />
          {tab === 'summary' && <SummaryTab record={record} onOpenRecord={onOpenRecord} />}
          {tab === 'approvals' && <ApprovalsTab record={record} onOpenRecord={onOpenRecord} />}
          {tab === 'financial' && <FinancialTab record={record} />}
          {tab === 'documents' && <DocumentsTab record={record} />}
          {tab === 'checks' && (
            <ChecksTab
              record={record}
              onRecordFinding={() => onRecordFinding(record, failedChecks)}
            />
          )}
          {tab === 'trail' && <RecordTrailTab record={record} />}
        </>
      )}
    </AuditorFrame>
  );
}

function RecordHeader({ record }: { record: AuditRecordDetail }) {
  const Icon = TYPE_ICONS[record.type] ?? LuFileText;
  const meta: [IconType, string, string][] = [
    [LuUser, 'Requested by', record.requester ?? '—'],
    [LuCalendar, `${recordTypeLabel(record.type)} date`, formatDate(record.created_at)],
    [LuBanknote, 'Total value', formatMoney(record.value)],
    [LuReceipt, 'Purchase order', record.purchase_order_reference ?? '—'],
    [
      LuClock,
      'Cycle time',
      record.cycle_days == null
        ? '—'
        : `${record.cycle_days} ${record.cycle_days === 1 ? 'day' : 'days'}`,
    ],
  ];
  return (
    <section className="card">
      <div className="auditor-record-head">
        <span className="auditor-record-head__icon">
          <Icon size={28} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2>
            {record.title}
            <Badge tone={statusTone(record.status)}>{record.status_label}</Badge>
            {record.open_exceptions > 0 && (
              <Badge tone="danger" icon={<LuFlag aria-hidden="true" />}>
                {record.open_exceptions} open{' '}
                {record.open_exceptions === 1 ? 'exception' : 'exceptions'}
              </Badge>
            )}
          </h2>
          <p>
            {[
              record.reference,
              record.department,
              record.school,
              record.supplier && `Supplier: ${record.supplier}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>
      <div className="auditor-meta">
        {meta.map(([MetaIcon, label, value]) => (
          <div key={label}>
            <MetaIcon size={22} aria-hidden="true" />
            <p className="m-0 min-w-0">
              <span>{label}</span>
              <strong>{value}</strong>
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
