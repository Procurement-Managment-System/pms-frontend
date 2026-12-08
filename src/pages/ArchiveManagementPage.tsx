import { useCallback, useEffect, useRef, useState } from 'react';
import { LuArchive, LuRotateCcw, LuShieldAlert, LuRefreshCw } from 'react-icons/lu';
import { ApiError } from '../api/client.ts';
import { archiveApi, type ArchivedDocument, type ArchivedRequisition, type RetentionPolicy } from '../api/configuration/archive.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { formatDate, formatDateTime } from '../lib/format/index.ts';
import { DataTable } from '../components/data/index.ts';
import { Button, Checkbox, Dialog, FormField, SearchInput, Select, Textarea } from '../design-system/ui/index.ts';
import { requisitionStatus } from '../lib/status/index.ts';

type View = 'eligible' | 'archived';
type PendingAction = { type: 'archive'; record: ArchivedRequisition } | { type: 'restore'; record: ArchivedRequisition } | null;

const button = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm font-semibold text-content hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60';

function applyRetentionRule(
  record: ArchivedRequisition,
  policy: RetentionPolicy | undefined,
  calculateEligibility: boolean,
): ArchivedRequisition {
  const retentionYears = Number(policy?.retention_years || 0);
  const retentionDays = Math.round(retentionYears * 365);
  if (!policy?.is_active || !retentionYears) return record;
  const activityDate = record.last_activity_at || record.updated_at;
  const activityTime = activityDate ? new Date(activityDate).getTime() : Number.NaN;
  const ageDays = record.age_days ?? (Number.isFinite(activityTime)
    ? Math.max(0, Math.floor((Date.now() - activityTime) / 86_400_000))
    : undefined);
  const eligibilityDate = Number.isFinite(activityTime) ? new Date(activityTime) : null;
  if (eligibilityDate) {
    eligibilityDate.setUTCFullYear(eligibilityDate.getUTCFullYear() + Math.floor(retentionYears));
    eligibilityDate.setUTCDate(eligibilityDate.getUTCDate() + Math.round((retentionYears % 1) * 365));
  }
  if (!calculateEligibility || typeof ageDays !== 'number') {
    return {
      ...record,
      retention_years: retentionYears,
      ...(eligibilityDate ? { eligible_on: eligibilityDate.toISOString().slice(0, 10) } : {}),
    };
  }
  const otherReasons = (record.reasons || []).filter((item) => !/retention|\d+\s*days?|eligible on/i.test(item));
  const retentionElapsed = ageDays >= retentionDays;
  const hasRetentionBlock = (record.reasons || []).some((item) => /retention|\d+\s*days?|eligible on/i.test(item));
  const otherChecksPass = record.eligible !== false || hasRetentionBlock;
  const eligible = retentionElapsed && otherChecksPass && otherReasons.length === 0 && !record.is_legal_hold && !record.is_archived;
  const reasons = [
    ...otherReasons,
    ...(!retentionElapsed ? [`Retention period: ${formatYears(retentionYears)}; ${formatYears(Math.max(0, retentionYears - ageDays / 365))} remaining.`] : []),
  ];
  return {
    ...record,
    retention_years: retentionYears,
    age_days: ageDays,
    eligible,
    reasons,
    ...(eligibilityDate ? { eligible_on: eligibilityDate.toISOString().slice(0, 10) } : {}),
  };
}

function formatYears(value: number) {
  const rounded = Number(value.toFixed(2));
  return `${rounded} ${rounded === 1 ? 'year' : 'years'}`;
}

function recordRetentionYears(record: ArchivedRequisition) {
  if (record.retention_years != null) return record.retention_years;
  return undefined;
}

function selectRequisitionPolicy(policies: RetentionPolicy[]) {
  const matching = policies.filter((policy) =>
    policy.record_type === 'requisitions.requisition',
  );
  const active = matching.filter((policy) => policy.is_active);
  const available = active.length ? active : matching;
  return available.find((policy) => /requisition retention/i.test(`${policy.name || ''} ${policy.description}`))
    || available[0];
}

export function ArchiveManagementPage({ onConfigureRules }: { onConfigureRules?: () => void }) {
  const [view, setView] = useState<View>('eligible');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [legalHold, setLegalHold] = useState('');
  const [includeBlocked, setIncludeBlocked] = useState(true);
  const [records, setRecords] = useState<ArchivedRequisition[]>([]);
  const [documents, setDocuments] = useState<ArchivedDocument[]>([]);
  const [policies, setPolicies] = useState<RetentionPolicy[]>([]);
  const [selected, setSelected] = useState<ArchivedRequisition | null>(null);
  const [pending, setPending] = useState<PendingAction>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [policyError, setPolicyError] = useState('');
  const [notice, setNotice] = useState('');
  const [storage, setStorage] = useState<{ ready: boolean; separate_disk: boolean } | null>(null);
  const loadVersion = useRef(0);
  const detailVersion = useRef(0);

  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    setLoading(true); setError('');
    const [recordsResult, documentsResult, policiesResult, storageResult] = await Promise.allSettled([
        view === 'eligible'
          ? archiveApi.eligible({ search: search.trim(), status, include_ineligible: includeBlocked })
          : archiveApi.archived({ search: search.trim(), status, is_legal_hold: legalHold === '' ? undefined : legalHold === 'true' }),
        archiveApi.documents({ archived: view === 'archived', include_blocked: includeBlocked, search: search.trim() }),
        archiveApi.policies(),
        archiveApi.storage(),
    ]);
    if (version !== loadVersion.current) return;
    setStorage(storageResult.status === 'fulfilled' ? storageResult.value : null);
    if (recordsResult.status === 'fulfilled') {
      setRecords(recordsResult.value);
      setError('');
    } else {
      const cause = recordsResult.reason;
      const message = cause instanceof Error ? cause.message : 'Archive records could not be loaded.';
      setError(cause instanceof ApiError && cause.status === 403 ? `Access denied. ${message}` : message);
      setRecords([]);
    }
    if (documentsResult.status === 'fulfilled') setDocuments(documentsResult.value);
    else setDocuments([]);
    if (policiesResult.status === 'fulfilled') {
      setPolicies(policiesResult.value); setPolicyError('');
    } else {
      setPolicies([]); setPolicyError(policiesResult.reason instanceof Error ? policiesResult.reason.message : 'Policy unavailable');
    }
    setLoading(false);
  }, [includeBlocked, legalHold, search, status, view]);

  useEffect(() => { void Promise.resolve().then(load); return () => { loadVersion.current += 1; }; }, [load]);

  const activeRequisitionPolicy = selectRequisitionPolicy(policies);
  const configuredRetentionYears = activeRequisitionPolicy
    ? Number(activeRequisitionPolicy.retention_years)
    : undefined;
  const displayRecords = records.map((record) => applyRetentionRule(record, activeRequisitionPolicy, view === 'eligible'));
  const eligibleCount = displayRecords.filter((record) => record.eligible).length;
  const archivedCount = records.length;

  async function inspect(record: ArchivedRequisition) {
    const version = ++detailVersion.current;
    setSelected(record);
    try {
      const detail = await archiveApi.detail(record.id);
      if (version === detailVersion.current) setSelected(applyRetentionRule(detail, activeRequisitionPolicy, view === 'eligible'));
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Record details could not be loaded.'); }
  }

  async function confirmAction() {
    if (!pending || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (pending.type === 'archive') await archiveApi.archive(pending.record.id, reason.trim());
      else await archiveApi.restore(pending.record.id);
      setNotice(pending.type === 'archive' ? 'Request archived.' : 'Request restored.');
      setPending(null); setReason(''); setSelected(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The requested archive action could not be completed.');
    } finally { setBusy(false); }
  }

  return <DashboardPageLayout
    eyebrow="Administration · Records management"
    title="Archive & retention"
    description="Review retention eligibility, inspect archived requisitions, and manage archive and restore actions."
    controls={<button className="refresh-action-button" type="button" onClick={() => void load()} disabled={loading}><LuRefreshCw size={16} aria-hidden="true"/>Refresh</button>}
  >
    <section className="grid gap-4 md:grid-cols-3">
      <article className="rounded-xl border border-line bg-panel p-4">
        <p className="m-0 text-sm text-muted">{view === 'eligible' ? 'Eligible records' : 'Archived records'}</p>
        <strong className="mt-1 block text-2xl">{loading ? '…' : view === 'eligible' ? eligibleCount : archivedCount}</strong>
      </article>
      <article className="rounded-xl border border-line bg-panel p-4">
        <p className="m-0 text-sm text-muted">Retention period</p>
        <strong className="mt-1 block text-lg">{policyError ? 'Unavailable' : configuredRetentionYears ? formatYears(configuredRetentionYears) : 'Not configured'}</strong>
        <p className="mb-0 mt-3 text-sm text-muted">{activeRequisitionPolicy ? 'Applied to closed requests and linked documents.' : 'Configure this in System Settings.'}</p>
      </article>
      <article className="rounded-xl border border-line bg-panel p-4">
        <p className="m-0 text-sm text-muted">Policy status</p>
        <strong className="mt-1 block text-lg">{policyError ? 'Unavailable' : activeRequisitionPolicy ? activeRequisitionPolicy.is_active ? 'Active' : 'Inactive' : 'Not configured'}</strong>
        {onConfigureRules && <div className="mt-3"><Button variant="outline" onClick={onConfigureRules}>Manage rules in System Settings</Button></div>}
      </article>
    </section>

    {notice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
    {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"><LuShieldAlert className="mt-0.5 shrink-0"/><div><strong>{error.startsWith('Access denied.') ? 'Access denied' : 'Archive data unavailable'}</strong><p className="mb-0 mt-1">{error}</p>{error.startsWith('Access denied.') && <p className="mb-0 mt-1 text-xs">This register is restricted to system administrators.</p>}</div></div>}

    <section className="overflow-hidden rounded-xl border border-line bg-panel">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <button type="button" className={`${button} ${view === 'eligible' ? 'border-primary bg-primary/10 text-primary' : ''}`} onClick={() => { setView('eligible'); setSelected(null); }}>Eligibility review</button>
        <button type="button" className={`${button} ${view === 'archived' ? 'border-primary bg-primary/10 text-primary' : ''}`} onClick={() => { setView('archived'); setSelected(null); }}>Archive register</button>
      </div>
      <DataTable
        label={view === 'archived' ? 'Archived requisitions and documents' : 'Requisitions and documents to review for archiving'}
        title="Records"
        countLabel={`${records.length + documents.length} ${records.length + documents.length === 1 ? 'record' : 'records'}`}
        framed={false}
        minWidthClass="min-w-215"
        toolbar={(
          <form className="grid grid-cols-1 items-end gap-3 md:grid-cols-2 xl:grid-cols-[minmax(18rem,2fr)_minmax(11rem,1fr)_minmax(15rem,1.5fr)_auto]" onSubmit={(event) => { event.preventDefault(); void load(); }}>
            <FormField label="Search requisitions" className="min-w-0"><SearchInput value={search} onValueChange={setSearch} placeholder="Search by title" /></FormField>
            <FormField label="Workflow status" className="min-w-0"><Select value={status} onChange={(event) => setStatus(event.target.value)} options={[{ value: '', label: 'All statuses' }, ...['DRAFT', 'SUBMITTED', 'RETURNED_FOR_REVISION', 'REJECTED', 'APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'].map((item) => ({ value: item, label: requisitionStatus(item).label }))]} /></FormField>
            {view === 'archived' ? <FormField label="Legal hold" className="min-w-0"><Select value={legalHold} onChange={(event) => setLegalHold(event.target.value)} options={[{ value: '', label: 'All records' }, { value: 'true', label: 'On legal hold' }, { value: 'false', label: 'No legal hold' }]} /></FormField>
              : <div className="self-end pb-2"><Checkbox label="Show ineligible records and reasons" checked={includeBlocked} onChange={(event) => setIncludeBlocked(event.target.checked)} /></div>}
            <div className="flex items-end justify-end"><Button variant="ghost" onClick={() => { setSearch(''); setStatus(''); setLegalHold(''); setIncludeBlocked(true); }}>Reset</Button></div>
          </form>
        )}
        loading={loading}
        rows={error ? [] : displayRecords}
        rowKey={(record) => record.id}
        empty={{ title: error ? 'Archive records could not be loaded.' : `No ${view === 'eligible' ? 'eligible' : 'archived'} records match these filters.` }}
        columns={[
          { key: 'requisition', header: 'Requisition', cell: (record) => <><button type="button" className="font-semibold text-primary hover:underline" onClick={() => void inspect(record)}>{record.title || `Requisition #${record.id}`}</button><div className="mt-1 text-xs text-muted">#{record.id} · {record.requester_name || 'Requester unavailable'} · {record.department_name || 'No department'}</div></> },
          { key: 'status', header: 'Status', cell: (record) => <><span>{record.status_display || record.status}</span><div className="text-xs text-muted">Payment: {record.payment_status_display || record.payment_status || '—'}</div></> },
          { key: 'retention', header: 'Retention / safeguard', cell: (record) => view === 'archived' ? record.is_legal_hold ? <span className="text-amber-700 dark:text-amber-300">Legal hold</span> : 'Archived' : record.eligible ? <span className="text-emerald-700 dark:text-emerald-300">Eligible · {recordRetentionYears(record) == null ? '—' : formatYears(recordRetentionYears(record)!)}</span> : <span className="text-rose-700 dark:text-rose-300">{record.reasons?.join('; ') || 'Not eligible'}</span> },
          { key: 'activity', header: view === 'archived' ? 'Archived by / date' : 'Last activity', cell: (record) => view === 'archived' ? <>{record.archived_by_name || 'Unknown'}<div className="text-xs text-muted">{formatDateTime(record.archived_at)}</div></> : <>{formatDateTime(record.last_activity_at || record.updated_at)}<div className="text-xs text-muted">Age: {record.age_days ?? '—'} days</div></> },
          { key: 'retention-date', header: 'Retention date', cell: (record) => view === 'eligible' ? record.eligible_on ? formatDate(record.eligible_on) : record.eligible ? 'Eligible now' : '—' : '—' },
          { key: 'action', header: 'Action', cell: (record) => <div className="flex gap-2"><button className={button} type="button" onClick={() => void inspect(record)}>Details</button>{view === 'eligible' ? <button className={button} type="button" disabled={!record.eligible} onClick={() => { setPending({ type: 'archive', record }); setReason(''); }}><LuArchive size={15}/>Archive</button> : <button className={button} type="button" onClick={() => setPending({ type: 'restore', record })}><LuRotateCcw size={15}/>Restore</button>}</div> },
        ]}
      />
      <div className="border-t border-line">
        <DataTable
          label={view === 'archived' ? 'Archived documents' : 'Documents to review for archiving'}
          title="Documents across the system"
          countLabel={`${documents.length} ${documents.length === 1 ? 'document' : 'documents'}`}
          framed={false}
          minWidthClass="min-w-215"
          loading={loading}
          rows={documents}
          rowKey={(document) => `document-${document.id}`}
          empty={{ title: 'No documents match these filters.' }}
          columns={[
            { key: 'document', header: 'Document', cell: (document) => <><span className="font-semibold">{document.original_name || document.title || 'Document'}</span><div className="mt-1 text-xs text-muted">{document.record_type_display} · {document.owner}</div></> },
            { key: 'eligibility', header: 'Retention / safeguard', cell: (document) => view === 'archived' ? 'Archived' : document.eligible ? <span className="text-emerald-700 dark:text-emerald-300">Eligible · {formatYears(Number(document.retention_years || 0))}</span> : <span className="text-rose-700 dark:text-rose-300">{document.reasons.join('; ') || 'Not eligible'}</span> },
            { key: 'activity', header: view === 'archived' ? 'Archive date' : 'Last activity', cell: (document) => formatDateTime(view === 'archived' ? document.archived_at : document.last_activity_at) },
            { key: 'eligible-on', header: 'Retention date', cell: (document) => view === 'eligible' ? document.eligible_on ? formatDate(document.eligible_on) : document.eligible ? 'Eligible now' : '—' : '—' },
            { key: 'action', header: 'Action', cell: (document) => view === 'eligible' ? <button className={button} type="button" disabled={!document.eligible || busy} onClick={async () => { setBusy(true); setError(''); try { await archiveApi.archiveDocument(document.id, ''); setNotice('Document archived.'); await load(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Document could not be archived.'); } finally { setBusy(false); } }}> <LuArchive size={15}/>Archive</button> : <button className={button} type="button" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await archiveApi.restoreDocument(document.id); setNotice('Document restored.'); await load(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Document could not be restored.'); } finally { setBusy(false); } }}><LuRotateCcw size={15}/>Restore</button> },
          ]}
        />
      </div>
      {policyError && <p className="m-0 border-t border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-700 dark:text-amber-300">Retention policy could not be loaded.</p>}
    </section>

    {selected && (
<Dialog open onClose={() => { detailVersion.current += 1; setSelected(null); }} title={selected.title} description={<>Requisition #{selected.id}</>} closeLabel="Close details" size="lg">
<dl className="mt-5 grid gap-4 sm:grid-cols-2">{[['Requester', selected.requester_name], ['Department', selected.department_name], ['Status', selected.status_display || selected.status], ['Payment', selected.payment_status_display || selected.payment_status], ['Created', formatDateTime(selected.created_at)], ['Last updated', formatDateTime(selected.updated_at)], ['Retention period', recordRetentionYears(selected) == null ? '—' : formatYears(recordRetentionYears(selected)!)], ['Eligible on', formatDate(selected.eligible_on)], ['Archived by', selected.archived_by_name], ['Archived date', formatDateTime(selected.archived_at)], ['Archive reason', selected.archive_reason], ['Legal hold', selected.is_legal_hold ? selected.legal_hold_reason || 'Yes' : 'No']].map(([label, value]) => <div key={label}><dt className="text-xs font-semibold uppercase text-muted">{label}</dt><dd className="mb-0 mt-1 text-sm">{value || '—'}</dd></div>)}</dl>
        {selected.reasons?.length ? <div className="mt-5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm"><strong>Archive eligibility</strong><ul className="mb-0 mt-2 list-disc pl-5">{selected.reasons.map((item) => <li key={item}>{item}</li>)}</ul></div> : null}
        <p className="mb-0 mt-5 text-xs text-muted">Documents and history are kept.</p>
</Dialog>
)}

    {!loading && <p className="text-sm text-muted">{!storage ? 'Archive storage unavailable.' : !storage.ready ? 'Archive storage not connected. Documents stay here.' : storage.separate_disk ? 'Eligible files across requisitions, suppliers, contracts, budgets, catalogues, audit records, and delivery records move to archive storage.' : 'Archive folder uses the same disk. No disk space saved.'}</p>}
    {pending && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"><section role="dialog" aria-modal="true" aria-labelledby="archive-action-title" className="w-full max-w-lg rounded-2xl border border-line bg-panel p-5 shadow-xl">
      <h2 id="archive-action-title" className="m-0 text-xl font-bold">{pending.type === 'archive' ? 'Archive requisition?' : 'Restore requisition?'}</h2>
      <p className="mt-2 text-sm text-muted">{pending.record.title || `Requisition #${pending.record.id}`}</p>
      {pending.type === 'archive' ? <label className="mt-4 block text-sm font-medium">Reason (optional)<Textarea className="mt-1 min-h-24 w-full" maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Add the reason for archiving"/></label> : <p className="text-sm text-muted">This will return the requisition to the active records list.</p>}
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      <footer className="mt-5 flex justify-end gap-2"><button className={button} type="button" disabled={busy} onClick={() => { setPending(null); setError(''); }}>Cancel</button><button className={`${button} border-primary bg-primary text-white`} type="button" disabled={busy} onClick={() => void confirmAction()}>{busy ? 'Working…' : pending.type === 'archive' ? 'Confirm archive' : 'Confirm restore'}</button></footer>
    </section></div>}
  </DashboardPageLayout>;
}
