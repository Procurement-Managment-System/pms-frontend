import { useEffect, useMemo, useState } from 'react';
import { LuCheck, LuClock, LuRefreshCw, LuSearch, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { useApiCollection } from '../hooks/useApiCollection.ts';
import {
  adminConfigurationApi,
  type AdminConfigurationChange,
} from '../api/settings/systemSettings.ts';
import { notifyNotificationsChanged } from '../api/activity/notifications.ts';

const configurationChangesPath = '/api/configuration/changes/?assigned=true&include_reviewed=true';
const statuses = ['Pending review', 'Approved', 'Rejected'] as const;

type Props = { focusChangeId?: string | null; onOpenSchools: () => void; onOpenConfigurations: () => void };

export function CfoConfigurationApprovalsPage({ focusChangeId, onOpenSchools, onOpenConfigurations }: Props) {
  const api = useApiCollection<AdminConfigurationChange>(configurationChangesPath);
  const [status, setStatus] = useState<string>('Pending review');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>();
  const [note, setNote] = useState('');

  useEffect(() => {
    if (focusChangeId && api.records.some((change) => change.id === focusChangeId)) {
      setSelectedId(focusChangeId);
      return;
    }
    if (!selectedId && api.records.length) {
      setSelectedId(api.records.find((change) => change.status === 'Pending review')?.id ?? api.records[0].id);
    }
  }, [api.records, focusChangeId, selectedId]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return api.records.filter((change) => {
      const matchesStatus = !status || change.status === status;
      const matchesSearch = !query || [
        change.tab,
        change.record.name,
        change.record.code,
        change.record.scope,
        change.proposed_by_name,
        change.reason,
      ].some((value) => value?.toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [api.records, search, status]);
  const selected = api.records.find((change) => change.id === selectedId);

  async function decide(action: 'approve' | 'reject') {
    if (!selected) return;
    const saved = await api.run(() => adminConfigurationApi.reviewChange(selected.id, action, note.trim()));
    if (!saved) return;
    api.reload();
    notifyNotificationsChanged();
    window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/configuration/workspace/' } }));
    setNote('');
  }

  return (
    <DashboardPageLayout
      eyebrow="Chief Financial Officer / Oversight"
      title="Configuration approvals"
      description="Review system administrator changes and approve them before they become active."
      controls={
        <button type="button" onClick={api.reload} disabled={api.busy} className="secondary-button !inline-flex items-center gap-2 disabled:opacity-50">
          <LuRefreshCw aria-hidden="true" /> Refresh
        </button>
      }
    >
      <div className="cfo-approval-tabs" aria-label="Approval type">
        <button type="button" className="cfo-approval-tab" onClick={onOpenSchools}>School approvals</button>
        <button type="button" aria-current="page" className="cfo-approval-tab" onClick={onOpenConfigurations}>Configuration approvals</button>
      </div>
      {api.error && <p role="alert" className="rounded-xl border border-red-300 bg-panel p-4 text-sm text-red-600">{api.error}</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        {statuses.map((value) => {
          const Icon = value === 'Approved' ? LuCheck : value === 'Rejected' ? LuX : LuClock;
          const count = api.records.filter((change) => change.status === value).length;
          return (
            <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)} className={`flex items-center gap-3 rounded-xl border bg-panel p-4 text-left ${status === value ? 'border-accent' : 'border-line'}`}>
              <Icon className="text-accent" size={21} aria-hidden="true" />
              <span><span className="block text-xs text-muted">{value}</span><strong className="text-xl">{api.loading ? '—' : count}</strong></span>
            </button>
          );
        })}
      </div>
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.9fr)]">
        <section aria-label="Configuration changes" className="min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-lg font-semibold">Submitted changes</h2>
            <span className="text-xs text-muted">{visible.length} shown</span>
          </div>
          <label className="mb-4 flex items-center gap-2 rounded-lg border border-line bg-surface px-3">
            <LuSearch aria-hidden="true" />
            <input aria-label="Search configuration changes" className="min-h-10 min-w-0 w-full bg-transparent text-sm" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search module, record, proposer…" />
          </label>
          {api.loading && <p role="status" className="text-sm text-muted">Loading configuration changes…</p>}
          {!api.loading && !visible.length && <div className="py-10 text-center"><h3 className="text-sm font-semibold">No changes in this view</h3><p className="text-sm text-muted">Submitted system administrator configurations will appear here.</p></div>}
          <div className="grid gap-3">
            {visible.map((change) => (
              <button key={change.id} type="button" aria-pressed={selectedId === change.id} onClick={() => { setSelectedId(change.id); setNote(''); }} className={`w-full rounded-lg border p-4 text-left ${selectedId === change.id ? 'border-accent bg-surface' : 'border-line bg-panel'}`}>
                <div className="flex flex-wrap justify-between gap-2"><strong className="break-words text-sm">{change.record.name || change.record.code || change.tab}</strong><span className="text-xs text-muted">{change.status}</span></div>
                <p className="mb-1 mt-1 text-xs text-accent">{change.tab}{change.record.kind ? ` · ${change.record.kind}` : ''}</p>
                <p className="mb-1 mt-1 text-xs text-muted">Submitted by {change.proposed_by_name || 'System administrator'} · Effective {change.effective}</p>
                <p className="m-0 line-clamp-2 text-xs text-muted">{change.reason}</p>
              </button>
            ))}
          </div>
        </section>
        <section aria-label="Configuration review details" className="min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-5">
          {!selected ? (
            <div className="py-12 text-center"><h2 className="text-lg font-semibold">Review a configuration</h2><p className="text-sm text-muted">Select a submitted change to compare its current and proposed values.</p></div>
          ) : (
            <>
              <p className="mb-1 mt-0 text-xs font-semibold uppercase tracking-wide text-accent">{selected.tab}</p>
              <h2 className="m-0 break-words text-lg font-semibold">{selected.record.name || selected.record.code || 'Configuration change'}</h2>
              <p className="mt-2 text-sm text-muted">{selected.status} · {selected.approval_route || 'Chief Financial Officer'}</p>
              <dl className="my-5 grid gap-3 sm:grid-cols-2">
                {([
                  ['Record code', selected.record.code],
                  ['Scope', selected.record.scope],
                  ['Proposed by', selected.proposed_by_name],
                  ['Effective date', selected.effective],
                  ['Reason', selected.reason],
                  ['Decision note', selected.review_note],
                ] as [string, unknown][]).filter(([, value]) => value).map(([label, value]) => (
                  <div key={label as string} className={label === 'Reason' || label === 'Decision note' ? 'sm:col-span-2' : ''}>
                    <dt className="mb-1 text-xs text-muted">{label}</dt>
                    <dd className="m-0 whitespace-pre-wrap break-words text-sm">{String(value)}</dd>
                  </div>
                ))}
              </dl>
              <div className="grid gap-3 lg:grid-cols-2">
                <details open className="min-w-0 rounded-lg border border-line bg-surface p-3">
                  <summary className="cursor-pointer text-xs font-semibold">Current configuration</summary>
                  <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words text-[10px]">{JSON.stringify(selected.before ?? {}, null, 2)}</pre>
                </details>
                <details open className="min-w-0 rounded-lg border border-line bg-surface p-3">
                  <summary className="cursor-pointer text-xs font-semibold">Proposed configuration</summary>
                  <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words text-[10px]">{JSON.stringify(selected.record, null, 2)}</pre>
                </details>
              </div>
              {selected.can_review ? (
                <div className="mt-5 border-t border-line pt-5">
                  <label className="grid gap-2 text-sm">Review note<textarea rows={3} disabled={api.busy} className="w-full min-w-0 rounded-lg border border-line bg-surface p-3" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Required when rejecting. Explain what needs to change." /></label>
                  <p className="text-xs text-muted">Approving applies this configuration. Rejecting returns it to the system administrator with your note.</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button type="button" className="primary-button !inline-flex items-center gap-2 disabled:opacity-50" disabled={api.busy || selected.status !== 'Pending review'} onClick={() => void decide('approve')}><LuCheck aria-hidden="true" />{api.busy ? 'Saving…' : 'Approve and apply'}</button>
                    <button type="button" className="secondary-button !inline-flex items-center gap-2 !text-red-600 disabled:opacity-50" disabled={api.busy || !note.trim() || selected.status !== 'Pending review'} onClick={() => void decide('reject')}><LuX aria-hidden="true" />Reject</button>
                  </div>
                </div>
              ) : selected.status === 'Pending review' ? (
                <p className="mt-5 rounded-lg border border-line bg-surface p-3 text-sm text-muted">Only the CFO can approve or reject this configuration.</p>
              ) : (
                <p className="mt-5 rounded-lg border border-line bg-surface p-3 text-sm text-muted">Decision recorded by {selected.reviewed_by_name || 'the approver'}.</p>
              )}
            </>
          )}
        </section>
      </div>
    </DashboardPageLayout>
  );
}
