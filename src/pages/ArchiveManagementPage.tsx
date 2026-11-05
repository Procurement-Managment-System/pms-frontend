import { useCallback, useEffect, useMemo, useState } from 'react';
import { LuArchive, LuRotateCcw, LuSearch, LuShieldAlert, LuRefreshCw, LuX } from 'react-icons/lu';
import { ApiError } from '../api/client.ts';
import { archiveApi, type ArchivedRequisition, type RetentionPolicy } from '../api/configuration/archive.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

type View = 'eligible' | 'archived';
type PendingAction = { type: 'archive'; record: ArchivedRequisition } | { type: 'restore'; record: ArchivedRequisition } | { type: 'policy'; policy: RetentionPolicy } | null;

const dateText = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Kampala',
  }).format(date);
};
const shortDate = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(date);
};
const control = 'min-h-10 rounded-lg border border-line bg-panel px-3 py-2 text-sm text-content';
const button = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm font-semibold text-content hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60';

export function ArchiveManagementPage() {
  const [view, setView] = useState<View>('eligible');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [legalHold, setLegalHold] = useState('');
  const [includeBlocked, setIncludeBlocked] = useState(true);
  const [records, setRecords] = useState<ArchivedRequisition[]>([]);
  const [policies, setPolicies] = useState<RetentionPolicy[]>([]);
  const [selected, setSelected] = useState<ArchivedRequisition | null>(null);
  const [pending, setPending] = useState<PendingAction>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [policyError, setPolicyError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError(''); setNotice('');
    const [recordsResult, policiesResult] = await Promise.allSettled([
        view === 'eligible'
          ? archiveApi.eligible({ search: search.trim(), status, include_ineligible: includeBlocked })
          : archiveApi.archived({ search: search.trim(), status, is_legal_hold: legalHold === '' ? undefined : legalHold === 'true' }),
        archiveApi.policies(),
    ]);
    if (recordsResult.status === 'fulfilled') {
      setRecords(recordsResult.value);
      setError('');
    } else {
      const cause = recordsResult.reason;
      const message = cause instanceof Error ? cause.message : 'Archive records could not be loaded.';
      setError(cause instanceof ApiError && cause.status === 403 ? `Access denied. ${message}` : message);
      setRecords([]);
    }
    if (policiesResult.status === 'fulfilled') {
      setPolicies(policiesResult.value); setPolicyError('');
    } else {
      setPolicies([]); setPolicyError(policiesResult.reason instanceof Error ? policiesResult.reason.message : 'Policy unavailable');
    }
    setLoading(false);
  }, [includeBlocked, legalHold, search, status, view]);

  useEffect(() => { void load(); }, [load]);

  const retentionPolicy = useMemo(() => policies[0], [policies]);
  const eligibleCount = records.filter((record) => record.eligible).length;
  const archivedCount = records.length;

  async function inspect(record: ArchivedRequisition) {
    setSelected(record);
    try { setSelected(await archiveApi.detail(record.id)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Record details could not be loaded.'); }
  }

  async function confirmAction() {
    if (!pending || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (pending.type === 'archive') await archiveApi.archive(pending.record.id, reason.trim());
      else if (pending.type === 'restore') await archiveApi.restore(pending.record.id);
      else await archiveApi.updatePolicy(pending.policy.id, { is_active: !pending.policy.is_active });
      setNotice(pending.type === 'archive' ? 'Record archived successfully.' : pending.type === 'restore' ? 'Record restored successfully.' : `Retention policy ${pending.policy.is_active ? 'paused' : 'activated'}.`);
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
    controls={<button className={button} type="button" onClick={() => void load()} disabled={loading}><LuRefreshCw size={16}/>Refresh</button>}
  >
    <section className="grid gap-4 md:grid-cols-3">
      <article className="rounded-xl border border-line bg-panel p-4"><p className="m-0 text-sm text-muted">{view === 'eligible' ? 'Eligible records' : 'Archived records'}</p><strong className="mt-1 block text-2xl">{loading ? '…' : view === 'eligible' ? eligibleCount : archivedCount}</strong></article>
      <article className="rounded-xl border border-line bg-panel p-4"><p className="m-0 text-sm text-muted">Retention period</p><strong className="mt-1 block text-lg">{retentionPolicy ? `${retentionPolicy.retention_days} days` : 'Not configured'}</strong><span className="text-xs text-muted">{retentionPolicy?.record_type_display ?? 'Requisitions'}</span></article>
      <article className="rounded-xl border border-line bg-panel p-4"><p className="m-0 text-sm text-muted">Policy status</p><strong className="mt-1 block text-lg">{retentionPolicy ? retentionPolicy.is_active ? 'Active' : 'Paused' : 'Unavailable'}</strong><div className="mt-2 flex items-center justify-between gap-2"><span className="text-xs text-muted">Eligibility follows the configured period and safeguards.</span>{retentionPolicy && <button className={button} type="button" onClick={() => setPending({ type: 'policy', policy: retentionPolicy })}>{retentionPolicy.is_active ? 'Pause policy' : 'Activate policy'}</button>}</div></article>
    </section>

    {notice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
    {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"><LuShieldAlert className="mt-0.5 shrink-0"/><div><strong>{error.startsWith('Access denied.') ? 'Access denied' : 'Archive data unavailable'}</strong><p className="mb-0 mt-1">{error}</p>{error.startsWith('Access denied.') && <p className="mb-0 mt-1 text-xs">This register is restricted to system administrators.</p>}</div></div>}

    <section className="overflow-hidden rounded-xl border border-line bg-panel">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <button type="button" className={`${button} ${view === 'eligible' ? 'border-primary bg-primary/10 text-primary' : ''}`} onClick={() => { setView('eligible'); setSelected(null); }}>Eligibility review</button>
        <button type="button" className={`${button} ${view === 'archived' ? 'border-primary bg-primary/10 text-primary' : ''}`} onClick={() => { setView('archived'); setSelected(null); }}>Archive register</button>
      </div>
      <form className="grid gap-3 border-b border-line bg-surface/50 p-4 md:grid-cols-2 xl:grid-cols-4" onSubmit={(event) => { event.preventDefault(); void load(); }}>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted">Search requisitions
          <span className="relative"><LuSearch size={16} className="absolute left-3 top-3 text-muted"/><input className={`${control} w-full pl-9`} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by title"/></span>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted">Workflow status
          <select className={control} value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{['APPROVED', 'REJECTED', 'RETURNED', 'COMPLETED', 'CLOSED', 'PAID'].map((item) => <option key={item} value={item}>{item}</option>)}</select>
        </label>
        {view === 'archived' ? <label className="flex flex-col gap-1 text-xs font-medium text-muted">Legal hold
          <select className={control} value={legalHold} onChange={(event) => setLegalHold(event.target.value)}><option value="">All records</option><option value="true">On legal hold</option><option value="false">No legal hold</option></select>
        </label> : <label className="flex items-center gap-2 self-end pb-2 text-sm text-content"><input type="checkbox" checked={includeBlocked} onChange={(event) => setIncludeBlocked(event.target.checked)}/>Show ineligible records and reasons</label>}
        <div className="flex items-end gap-2"><button className={button} type="submit" disabled={loading}>Apply filters</button><button className={button} type="button" onClick={() => { setSearch(''); setStatus(''); setLegalHold(''); }}>Reset</button></div>
      </form>
      {policyError && <p className="m-0 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-700 dark:text-amber-300">Retention policy could not be loaded.</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[850px] border-collapse text-left text-sm">
          <thead className="bg-surface text-xs uppercase tracking-wide text-muted"><tr>{['Requisition', 'Status', 'Retention / safeguard', view === 'archived' ? 'Archived by / date' : 'Last activity', 'Retention date', 'Action'].map((heading) => <th className="px-4 py-3 font-semibold" key={heading}>{heading}</th>)}</tr></thead>
          <tbody>
            {loading ? <tr><td className="px-4 py-10 text-center text-muted" colSpan={6}>Loading archive records…</td></tr> : !error && records.length === 0 ? <tr><td className="px-4 py-10 text-center text-muted" colSpan={6}>No {view === 'eligible' ? 'eligible' : 'archived'} requisitions match these filters.</td></tr> : records.map((record) => <tr key={record.id} className="border-t border-line align-top">
              <td className="px-4 py-3"><button type="button" className="font-semibold text-primary hover:underline" onClick={() => void inspect(record)}>{record.title || `Requisition #${record.id}`}</button><div className="mt-1 text-xs text-muted">#{record.id} · {record.requester_name || 'Requester unavailable'} · {record.department_name || 'No department'}</div></td>
              <td className="px-4 py-3"><span>{record.status_display || record.status}</span><div className="text-xs text-muted">Payment: {record.payment_status_display || record.payment_status || '—'}</div></td>
              <td className="px-4 py-3">{view === 'archived' ? record.is_legal_hold ? <span className="text-amber-700 dark:text-amber-300">Legal hold</span> : 'Archived' : record.eligible ? <span className="text-emerald-700 dark:text-emerald-300">Eligible · {record.retention_days ?? '—'} days</span> : <span className="text-rose-700 dark:text-rose-300">{record.reasons?.join('; ') || 'Not eligible'}</span>}</td>
              <td className="px-4 py-3">{view === 'archived' ? <>{record.archived_by_name || 'Unknown'}<div className="text-xs text-muted">{dateText(record.archived_at)}</div></> : <>{dateText(record.last_activity_at || record.updated_at)}<div className="text-xs text-muted">Age: {record.age_days ?? '—'} days</div></>}</td>
              <td className="px-4 py-3">{view === 'eligible' ? record.eligible_on ? shortDate(record.eligible_on) : record.eligible ? 'Eligible now' : '—' : 'Not provided by service'}</td>
              <td className="px-4 py-3"><div className="flex gap-2"><button className={button} type="button" onClick={() => void inspect(record)}>Details</button>{view === 'eligible' ? <button className={button} type="button" disabled={!record.eligible} onClick={() => { setPending({ type: 'archive', record }); setReason(''); }}><LuArchive size={15}/>Archive</button> : <button className={button} type="button" onClick={() => setPending({ type: 'restore', record })}><LuRotateCcw size={15}/>Restore</button>}</div></td>
            </tr>)}
          </tbody>
        </table>
      </div>
    </section>

    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="archive-detail-title" className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-2xl border border-line bg-panel p-5 shadow-xl">
        <header className="flex items-start justify-between gap-4"><div><p className="m-0 text-xs font-semibold text-muted">Requisition #{selected.id}</p><h2 id="archive-detail-title" className="mb-0 mt-1 text-xl font-bold">{selected.title}</h2></div><button className={button} type="button" aria-label="Close details" onClick={() => setSelected(null)}><LuX/></button></header>
        <dl className="mt-5 grid gap-4 sm:grid-cols-2">{[['Requester', selected.requester_name], ['Department', selected.department_name], ['Status', selected.status_display || selected.status], ['Payment', selected.payment_status_display || selected.payment_status], ['Created', dateText(selected.created_at)], ['Last updated', dateText(selected.updated_at)], ['Retention period', selected.retention_days == null ? '—' : `${selected.retention_days} days`], ['Eligible on', shortDate(selected.eligible_on)], ['Archived by', selected.archived_by_name], ['Archived date', dateText(selected.archived_at)], ['Archive reason', selected.archive_reason], ['Legal hold', selected.is_legal_hold ? selected.legal_hold_reason || 'Yes' : 'No']].map(([label, value]) => <div key={label}><dt className="text-xs font-semibold uppercase text-muted">{label}</dt><dd className="mb-0 mt-1 text-sm">{value || '—'}</dd></div>)}</dl>
        {selected.reasons?.length ? <div className="mt-5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm"><strong>Archive eligibility</strong><ul className="mb-0 mt-2 list-disc pl-5">{selected.reasons.map((item) => <li key={item}>{item}</li>)}</ul></div> : null}
        <p className="mb-0 mt-5 text-xs text-muted">Archived records are retained as soft archives. The current API does not expose an expiry or purge date.</p>
      </section>
    </div>}

    {pending && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"><section role="dialog" aria-modal="true" aria-labelledby="archive-action-title" className="w-full max-w-lg rounded-2xl border border-line bg-panel p-5 shadow-xl">
      <h2 id="archive-action-title" className="m-0 text-xl font-bold">{pending.type === 'archive' ? 'Archive requisition?' : pending.type === 'restore' ? 'Restore requisition?' : `${pending.policy.is_active ? 'Pause' : 'Activate'} retention policy?`}</h2>
      {pending.type === 'policy' ? <p className="mt-2 text-sm text-muted">{pending.policy.is_active ? 'Pausing the policy stops new eligibility checks until it is activated again.' : 'Activating the policy resumes retention eligibility checks.'}</p> : <p className="mt-2 text-sm text-muted">{pending.record.title || `Requisition #${pending.record.id}`}</p>}
      {pending.type === 'archive' ? <label className="mt-4 block text-sm font-medium">Reason (optional)<textarea className={`${control} mt-1 min-h-24 w-full`} maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Add the reason for archiving"/></label> : pending.type === 'restore' ? <p className="text-sm text-muted">This will return the requisition to the active records list.</p> : null}
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      <footer className="mt-5 flex justify-end gap-2"><button className={button} type="button" disabled={busy} onClick={() => { setPending(null); setError(''); }}>Cancel</button><button className={`${button} border-primary bg-primary text-white`} type="button" disabled={busy} onClick={() => void confirmAction()}>{busy ? 'Working…' : pending.type === 'archive' ? 'Confirm archive' : pending.type === 'restore' ? 'Confirm restore' : `Confirm ${pending.policy.is_active ? 'pause' : 'activation'}`}</button></footer>
    </section></div>}
  </DashboardPageLayout>;
}
