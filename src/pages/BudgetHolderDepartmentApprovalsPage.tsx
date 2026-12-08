import { useMemo, useState } from 'react';
import { LuBuilding2, LuCheck, LuClock, LuLayers3, LuRefreshCw, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { useApiCollection } from '../hooks/useApiCollection.ts';
import {
  adminConfigurationApi,
  type AdminConfigurationChange,
} from '../api/settings/systemSettings.ts';
import { notifyNotificationsChanged } from '../api/activity/notifications.ts';
import { SearchInput, Select, Textarea } from '../design-system/ui/index.ts';

const departmentChangesPath = '/api/configuration/changes/?assigned=true&include_reviewed=true&kind=Department';

export function BudgetHolderDepartmentApprovalsPage({ hideTitle = false }: { hideTitle?: boolean } = {}) {
  const api = useApiCollection<AdminConfigurationChange>(departmentChangesPath);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('Pending review');
  const [selectedId, setSelectedId] = useState<string>();
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState('');
  const [clickedAction, setClickedAction] = useState<'approve' | 'reject' | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const departmentChanges = useMemo(
    () => api.records.filter((change) => change.tab === 'Schools & departments' && change.record.kind === 'Department'),
    [api.records],
  );
  const visible = useMemo(
    () => departmentChanges.filter((change) =>
      (!status || change.status === status)
      && `${change.record.name} ${change.record.code} ${change.record.scope} ${change.proposed_by_name}`
        .toLowerCase().includes(search.toLowerCase()),
    ).sort((a, b) => !a.record.code ? (b.record.code ? 1 : 0) : !b.record.code ? -1 : a.record.code.localeCompare(b.record.code, undefined, { numeric: true, sensitivity: 'base' })),
    [departmentChanges, search, status],
  );
  const selected = departmentChanges.find((change) => change.id === selectedId);
  const approvable = visible.filter((change) => change.status === 'Pending review' && change.can_review);
  const figuresReady = !api.loading && !api.error;

  async function approveVisible() {
    if (!approvable.length || bulkBusy) return;
    setBulkBusy(true);
    setNotice('');
    let approved = 0;
    const failures: string[] = [];
    for (const change of approvable) {
      try {
        await adminConfigurationApi.reviewChange(change.id, 'approve');
        approved += 1;
      } catch {
        failures.push(change.record.name);
      }
    }
    setNotice(`${approved} approvals recorded.${failures.length ? ` Could not approve: ${failures.join(', ')}. Review and retry these individually.` : ''} Other assigned school heads may still need to approve.`);
    setBulkBusy(false);
    api.reload();
    notifyNotificationsChanged();
    window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/configuration/workspace/' } }));
  }

  async function decide(action: 'approve' | 'reject') {
    if (!selected) return;
    setClickedAction(action);
    if (action === 'reject' && !note.trim()) {
      api.setError('Enter a review note before rejecting this department proposal.');
      setClickedAction(null);
      return;
    }
    setNotice('');
    const saved = await api.run(() => adminConfigurationApi.reviewChange(selected.id, action, note.trim()));
    setClickedAction(null);
    if (!saved) return;
    setNotice(action === 'reject'
      ? `${selected.record.name} was rejected. The proposer can review your note.`
      : saved.status === 'Pending review'
        ? `Your approval for ${selected.record.name} was recorded. It is waiting for the other assigned Head(s) of School.`
        : `${selected.record.name} was approved and applied.`);
    api.reload();
    notifyNotificationsChanged();
    window.dispatchEvent(new CustomEvent('greenhill:records-changed', {
      detail: { path: '/api/configuration/workspace/' },
    }));
    setSelectedId(undefined);
    setNote('');
  }

  return (
    <DashboardPageLayout
      eyebrow="Budget Holder / Approvals"
      title="Department approvals"
      description="Review department proposals assigned to you as a Head of School. Every assigned school head must approve before a multi-school proposal takes effect."
      hideTitle={hideTitle}
      className="cfo-approvals-page"
      controls={
        <button type="button" onClick={api.reload} disabled={api.busy || api.loading} className="cfo-refresh-button secondary-button !inline-flex items-center gap-2 disabled:opacity-50">
          <LuRefreshCw aria-hidden="true" /> Refresh
        </button>
      }
    >
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'All proposals', value: '', icon: LuLayers3 },
          { label: 'Awaiting review', value: 'Pending review', icon: LuClock },
          { label: 'Approved', value: 'Approved', icon: LuCheck },
          { label: 'Rejected', value: 'Rejected', icon: LuX },
        ].map(({ label, value, icon: Icon }) => (
          <button type="button" key={value} aria-pressed={status === value} onClick={() => setStatus(value)} className={`flex items-center gap-4 rounded-xl border bg-panel p-5 text-left ${status === value ? 'border-accent' : 'border-line'}`}>
            <Icon className="text-accent" size={24} aria-hidden="true" />
            <span><span className="block text-sm text-muted">{label}</span><strong className="inline-flex min-h-8 items-center text-2xl" aria-live="polite">{!figuresReady ? api.loading ? <span role="status" className="inline-flex items-center gap-2 text-sm font-normal text-muted"><LuRefreshCw className="animate-spin" size={16} aria-hidden="true" /><span className="sr-only">Loading {label.toLowerCase()}</span></span> : '—' : departmentChanges.filter((change) => !value || change.status === value).length}</strong></span>
          </button>
        ))}
      </div>
      {notice && <p role="status" className="rounded-xl border border-line bg-panel p-4 text-sm">{notice}</p>}
      {api.error && <p role="alert" className="rounded-xl border border-red-300 bg-panel p-4 text-sm text-red-600 dark:text-red-300">{api.error}</p>}
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)]">
        <section className="min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-5" aria-label="Department proposals">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="m-0 text-lg font-semibold">Department proposals</h2><span className="text-xs text-muted" aria-live="polite">{!figuresReady ? api.loading ? 'Loading proposals…' : 'Proposals unavailable' : `${visible.length} ${visible.length === 1 ? 'proposal' : 'proposals'}`}</span><button type="button" className="secondary-button" disabled={!figuresReady || bulkBusy || api.busy || !approvable.length} onClick={() => void approveVisible()}>{bulkBusy ? 'Recording approvals…' : figuresReady ? `Approve all shown (${approvable.length})` : 'Loading…'}</button></div>
          <div className="min-w-0"><SearchInput value={search} onValueChange={setSearch} placeholder="Department, school, code or proposer" aria-label="Search department proposals" /></div>
          <label className="mb-4 flex items-center gap-3 text-sm">Status<Select aria-label="Filter department proposal status" value={status} onChange={(event) => setStatus(event.target.value)} className="min-w-0"><option value="">All decisions</option><option>Pending review</option><option>Approved</option><option>Rejected</option></Select></label>
          {api.loading && <p role="status" className="inline-flex items-center gap-2 text-sm text-muted"><LuRefreshCw className="animate-spin" size={16} aria-hidden="true" />Loading department proposals…</p>}
          {!api.loading && !api.error && !visible.length && <div className="py-10 text-center"><LuBuilding2 size={32} className="mx-auto mb-3 text-muted" aria-hidden="true" /><h3 className="text-sm font-semibold">No proposals assigned to you</h3><p className="text-sm text-muted">Department changes for schools you oversee will appear here.</p></div>}
          <div className="grid gap-3">{visible.map((change) => <button type="button" key={change.id} onClick={() => { setSelectedId(change.id); setNote(''); setClickedAction(null); }} aria-pressed={selectedId === change.id} className={`w-full rounded-lg border p-4 text-left ${selectedId === change.id ? 'border-accent bg-surface' : 'border-line bg-panel'}`}><div className="flex flex-wrap justify-between gap-2"><strong className="break-words text-sm">{change.record.name}</strong><span className="text-xs text-muted">{change.status}</span></div><p className="mb-2 mt-1 text-xs text-muted">{change.record.code || 'Department'} Â· {change.record.scope} Â· Effective {change.effective}</p><p className="m-0 break-words text-xs">Proposed by {change.proposed_by_name}</p></button>)}</div>
        </section>
        <section aria-label="Department proposal review details" className="min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-5">
          {!selected ? <div className="py-12 text-center"><LuBuilding2 className="mx-auto mb-3 text-accent" size={36} aria-hidden="true" /><h2 className="text-lg font-semibold">Review a department</h2><p className="text-sm text-muted">Select a proposal to inspect its details and make a decision.</p></div> : <>
            <h2 className="m-0 break-words text-lg font-semibold">{selected.record.name}</h2>
            <p className="mt-2 text-sm text-muted">{selected.status} Â· {selected.approval_route || 'Head of school'}</p>
            <dl className="my-5 grid gap-4 sm:grid-cols-2">{Object.entries({
              'Department code': selected.record.code,
              School: selected.record.scope,
              'Department head': selected.record.owner,
              'Added by': selected.proposed_by_name,
              'Effective date': selected.effective,
              Description: selected.record.value,
              'Reason for change': selected.reason,
              'Decision by': selected.reviewed_by_name,
              'Decision note': selected.review_note,
            }).filter(([, value]) => value).map(([label, value]) => <div key={label} className={label === 'Description' || label === 'Decision note' ? 'sm:col-span-2' : ''}><dt className="mb-1 text-xs text-muted">{label}</dt><dd className="m-0 whitespace-pre-wrap break-words text-sm">{String(value)}</dd></div>)}</dl>
            {selected.status === 'Pending review' && selected.can_review ? <div className="border-t border-line pt-5"><label className="grid gap-2 text-sm">Review note<Textarea rows={4} disabled={api.busy || bulkBusy} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Required when rejecting. Explain what needs to change." className="w-full min-w-0" /></label><p className="text-xs text-muted">Your approval is recorded against this proposal. Any other assigned Head(s) of School must also approve it.</p><div className="mt-4 flex flex-wrap gap-3"><button type="button" disabled={api.busy || bulkBusy} onClick={() => void decide('approve')} className={`cfo-review-action ${clickedAction === 'approve' ? 'is-clicked' : ''}`}><LuCheck aria-hidden="true" />{api.busy ? 'Savingâ€¦' : 'Approve department'}</button><button type="button" disabled={api.busy || bulkBusy || !note.trim()} onClick={() => void decide('reject')} className={`cfo-review-action cfo-review-action--reject ${clickedAction === 'reject' ? 'is-clicked' : ''}`}><LuX aria-hidden="true" />Reject department</button></div></div> : <p className="rounded-lg border border-line bg-surface p-3 text-sm text-muted">{selected.status === 'Pending review' ? 'Your decision has been recorded or this proposal is assigned to another reviewer.' : `Decision recorded by ${selected.reviewed_by_name || 'the assigned approver'}.`}</p>}
          </>}
        </section>
      </div>
    </DashboardPageLayout>
  );
}
