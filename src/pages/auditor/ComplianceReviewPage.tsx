import { Fragment, useState } from 'react';
import {
  LuArrowUpRight,
  LuCheck,
  LuChevronRight,
  LuFileText,
  LuInfo,
  LuNotebookPen,
  LuX,
} from 'react-icons/lu';
import {
  auditorApi,
  auditUnavailableMessage,
  type AuditRecordRef,
  type ComplianceRequirement,
  type ComplianceResult,
} from '../../api/audit/auditor.ts';
import { Badge, Button, DashboardPanel, Input } from '../../design-system/index.ts';
import { formatDateTime } from '../../lib/format/index.ts';
import { AuditNotice, AuditorFrame } from './auditorShared.tsx';
import { useAuditResource } from './auditorHelpers.ts';

import { RecordPicker } from './ComplianceRecordPicker.tsx';
type Results = Record<number, { result: ComplianceResult | null; note: string }>;

const RESULT_OPTIONS: { value: ComplianceResult; label: string; className: string }[] = [
  { value: 'met', label: 'Met', className: 'is-met' },
  { value: 'not_met', label: 'Not met', className: 'is-not-met' },
  { value: 'not_applicable', label: 'N/A', className: 'is-na' },
];

export function ComplianceReviewPage({
  record,
  onSelectRecord,
  onClearRecord,
  onOpenRecord,
  onRaiseFinding,
  onSaved,
}: {
  record: Pick<AuditRecordRef, 'type' | 'id'> | null;
  onSelectRecord: (record: Pick<AuditRecordRef, 'type' | 'id'>) => void;
  onClearRecord: () => void;
  onOpenRecord: (record: Pick<AuditRecordRef, 'type' | 'id'>) => void;
  onRaiseFinding: (record: AuditRecordRef, failed: ComplianceRequirement[]) => void;
  onSaved: (message: string) => void;
}) {
  if (!record) return <RecordPicker onSelect={onSelectRecord} />;
  return (
    <Checklist
      key={`${record.type}-${record.id}`}
      target={record}
      onSelectRecord={onSelectRecord}
      onClearRecord={onClearRecord}
      onOpenRecord={onOpenRecord}
      onRaiseFinding={onRaiseFinding}
      onSaved={onSaved}
    />
  );
}

function Checklist({
  target,
  onSelectRecord,
  onClearRecord,
  onOpenRecord,
  onRaiseFinding,
  onSaved,
}: {
  target: Pick<AuditRecordRef, 'type' | 'id'>;
  onSelectRecord: (record: Pick<AuditRecordRef, 'type' | 'id'>) => void;
  onClearRecord: () => void;
  onOpenRecord: (record: Pick<AuditRecordRef, 'type' | 'id'>) => void;
  onRaiseFinding: (record: AuditRecordRef, failed: ComplianceRequirement[]) => void;
  onSaved: (message: string) => void;
}) {
  const review = useAuditResource(
    (signal) => auditorApi.compliance(target.type, target.id, signal),
    [target.type, target.id],
    'the compliance checklist',
  );
  const [results, setResults] = useState<Results>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const data = review.data;

  const requirements = data?.requirements ?? [];
  // Saved answers come from the server; the auditor's unsaved changes override them.
  const resultOf = (item: ComplianceRequirement) =>
    results[item.id] ?? { result: item.result, note: item.note ?? '' };
  const counts = {
    met: requirements.filter((item) => resultOf(item).result === 'met').length,
    not_met: requirements.filter((item) => resultOf(item).result === 'not_met').length,
    not_applicable: requirements.filter((item) => resultOf(item).result === 'not_applicable')
      .length,
  };
  const checked = counts.met + counts.not_met + counts.not_applicable;
  const pending = requirements.length - checked;
  const failed = requirements.filter((item) => resultOf(item).result === 'not_met');
  const groups = [...new Set(requirements.map((item) => item.group))];
  const missingNotes = failed.filter((item) => !resultOf(item).note.trim());
  const setResult = (
    id: number,
    value: Partial<{ result: ComplianceResult | null; note: string }>,
  ) =>
    setResults((current) => {
      const item = requirements.find((entry) => entry.id === id);
      const base = current[id] ?? { result: item?.result ?? null, note: item?.note ?? '' };
      return { ...current, [id]: { ...base, ...value } };
    });

  const save = async () => {
    if (!data) return;
    if (missingNotes.length) {
      setSaveError('Add a note to every requirement marked Not met.');
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      await auditorApi.saveCompliance(
        target.type,
        target.id,
        requirements.map((item) => ({
          requirement_id: item.id,
          result: resultOf(item).result,
          note: resultOf(item).note.trim(),
        })),
      );
      onSaved(`Compliance review saved for ${data.record.reference}`);
      setResults({});
      review.reload();
    } catch (reason) {
      setSaveError(auditUnavailableMessage(reason, 'saving compliance reviews'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuditorFrame
      title="Compliance review"
      description={
        data?.sample
          ? `${data.sample.name} sample · record ${data.sample.position} of ${data.sample.size}`
          : data
            ? `${data.record.reference} · ${data.record.title}`
            : undefined
      }
      actions={
        <Button
          variant="outline"
          iconStart={<LuFileText aria-hidden="true" />}
          onClick={onClearRecord}
        >
          Change record
        </Button>
      }
    >
      {review.error && (
        <AuditNotice>
          {review.error}{' '}
          <button type="button" className="auditor-link" onClick={review.reload}>
            Try again
          </button>
        </AuditNotice>
      )}
      {review.loading && !data && (
        <p className="auditor-empty" role="status">
          Loading checklist…
        </p>
      )}
      {data && (
        <div className="auditor-grid auditor-grid--side">
          <DashboardPanel
            title="Requirements checklist"
            description={`${requirements.length} requirements · ${data.record.reference} · ${data.record.title}`}
            action={
              <button
                type="button"
                className="auditor-link inline-flex items-center gap-1 text-xs"
                onClick={() => onOpenRecord(data.record)}
              >
                View record <LuArrowUpRight aria-hidden="true" />
              </button>
            }
          >
            <div className="overflow-x-auto">
              <table className="auditor-checklist w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-table text-left text-xs font-semibold text-muted">
                    <th className="px-3 py-2.5">Requirement</th>
                    <th className="px-3 py-2.5">Policy</th>
                    <th className="px-3 py-2.5">Evidence</th>
                    <th className="px-3 py-2.5">Result</th>
                    <th className="px-3 py-2.5">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((group) => (
                    <Fragment key={group}>
                      <tr className="auditor-group-row">
                        <td colSpan={5} className="px-3 py-2">
                          {group}
                        </td>
                      </tr>
                      {requirements
                        .filter((item) => item.group === group)
                        .map((item) => {
                          const current = resultOf(item);
                          const evidenceRecord = item.evidence?.record;
                          return (
                            <tr key={item.id} className="border-b border-line align-middle">
                              <td className="px-3 py-2.5 font-semibold">{item.requirement}</td>
                              <td className="whitespace-nowrap px-3 py-2.5 text-muted">
                                {item.policy_reference ?? '—'}
                              </td>
                              <td className="px-3 py-2.5">
                                {evidenceRecord ? (
                                  <button
                                    type="button"
                                    className="auditor-link"
                                    onClick={() => onOpenRecord(evidenceRecord)}
                                  >
                                    {item.evidence?.label}
                                  </button>
                                ) : (
                                  (item.evidence?.label ?? <span className="text-muted">—</span>)
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                <div
                                  className="auditor-segment"
                                  role="group"
                                  aria-label={`Result: ${item.requirement}`}
                                >
                                  {RESULT_OPTIONS.map((option) => (
                                    <button
                                      key={option.value}
                                      type="button"
                                      className={option.className}
                                      aria-pressed={current.result === option.value}
                                      onClick={() =>
                                        setResult(item.id, {
                                          result:
                                            current.result === option.value ? null : option.value,
                                        })
                                      }
                                    >
                                      {current.result === option.value &&
                                        option.value === 'met' && <LuCheck aria-hidden="true" />}
                                      {current.result === option.value &&
                                        option.value === 'not_met' && <LuX aria-hidden="true" />}
                                      {option.label}
                                    </button>
                                  ))}
                                </div>
                              </td>
                              <td className="auditor-note px-3 py-2.5">
                                <Input
                                  size="sm"
                                  value={current.note}
                                  invalid={
                                    current.result === 'not_met' &&
                                    !current.note.trim() &&
                                    Boolean(saveError)
                                  }
                                  placeholder={
                                    current.result === 'not_met'
                                      ? 'Required: what was found'
                                      : current.result
                                        ? 'Optional note'
                                        : 'Not reviewed'
                                  }
                                  aria-label={`Note: ${item.requirement}`}
                                  onChange={(event) =>
                                    setResult(item.id, { note: event.target.value })
                                  }
                                />
                              </td>
                            </tr>
                          );
                        })}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            {saveError && (
              <div className="mt-4">
                <AuditNotice tone="danger">{saveError}</AuditNotice>
              </div>
            )}
            <div className="auditor-form-actions mt-5">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                <LuInfo aria-hidden="true" /> Saving records your review only. The procurement
                record is not changed.
              </span>
              <div>
                <Button
                  variant="outline"
                  iconStart={<LuNotebookPen aria-hidden="true" />}
                  disabled={!failed.length}
                  onClick={() =>
                    onRaiseFinding(
                      data.record,
                      failed.map((item) => ({ ...item, note: resultOf(item).note })),
                    )
                  }
                >
                  Raise finding from {failed.length} failed{' '}
                  {failed.length === 1 ? 'check' : 'checks'}
                </Button>
                <Button loading={saving} onClick={() => void save()}>
                  Save review
                </Button>
              </div>
            </div>
          </DashboardPanel>

          <div className="auditor-stack">
            <DashboardPanel title="Review progress">
              <p className="m-0 text-2xl font-bold">
                {checked}{' '}
                <span className="text-sm font-semibold text-muted">
                  of {requirements.length} checked
                </span>
              </p>
              <div className="auditor-bar my-3 flex" aria-hidden="true">
                <i
                  style={{
                    width: `${requirements.length ? (counts.met / requirements.length) * 100 : 0}%`,
                    background: 'var(--requester-green)',
                    borderRadius: 0,
                  }}
                />
                <i
                  style={{
                    width: `${requirements.length ? (counts.not_met / requirements.length) * 100 : 0}%`,
                    background: 'var(--requester-red)',
                    borderRadius: 0,
                  }}
                />
                <i
                  style={{
                    width: `${requirements.length ? (counts.not_applicable / requirements.length) * 100 : 0}%`,
                    background: 'var(--muted)',
                    borderRadius: 0,
                  }}
                />
              </div>
              {(
                [
                  ['success', 'Met', counts.met],
                  ['danger', 'Not met', counts.not_met],
                  ['neutral', 'Not applicable', counts.not_applicable],
                  ['warning', 'Not reviewed', pending],
                ] as const
              ).map(([tone, label, value]) => (
                <div key={label} className="flex items-center justify-between py-1.5">
                  <Badge tone={tone}>{label}</Badge>
                  <strong>{value}</strong>
                </div>
              ))}
              <dl className="auditor-kv mt-4 border-t border-line pt-4">
                <dt>Checklist</dt>
                <dd>{data.checklist_name ?? '—'}</dd>
                <dt>Reviewer</dt>
                <dd>{data.reviewer ?? 'Not saved yet'}</dd>
                <dt>Last saved</dt>
                <dd>{formatDateTime(data.updated_at)}</dd>
              </dl>
            </DashboardPanel>
            {data.next_record && (
              <DashboardPanel title="Next record">
                <button
                  type="button"
                  className="auditor-list-row"
                  onClick={() => data.next_record && onSelectRecord(data.next_record)}
                >
                  <span className="auditor-icon">
                    <LuFileText aria-hidden="true" />
                  </span>
                  <span>
                    <strong>{data.next_record.reference}</strong>
                    <small>{data.next_record.title}</small>
                  </span>
                  <LuChevronRight aria-hidden="true" />
                </button>
              </DashboardPanel>
            )}
          </div>
        </div>
      )}
    </AuditorFrame>
  );
}
