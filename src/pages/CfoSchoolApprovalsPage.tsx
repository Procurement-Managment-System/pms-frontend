import { useMemo, useState } from 'react';
import { LuArrowLeft, LuBuilding2, LuCheck, LuClock, LuRefreshCw, LuSearch, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { useApiCollection } from '../hooks/useApiCollection.ts';
import {
  adminConfigurationApi,
  type AdminConfigurationChange,
} from '../api/settings/systemSettings.ts';
import { notifyNotificationsChanged } from '../api/activity/notifications.ts';

type Props = {
  onOpenSchools: () => void;
  onOpenConfigurations: () => void;
  onBackToApproval?: () => void;
  showHeader?: boolean;
};

export function CfoSchoolApprovalsPage({ onOpenSchools, onOpenConfigurations, onBackToApproval, showHeader = true }: Props) {
  const api = useApiCollection<AdminConfigurationChange>(
    '/api/configuration/changes/?assigned=true&include_reviewed=true&kind=School',
  );
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('Pending review');
  const [selectedId, setSelectedId] = useState<string>();
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState('');
  const [clickedAction, setClickedAction] = useState<'approve' | 'reject' | null>(null);
  const visible = useMemo(
    () =>
      api.records.filter(
        (change) =>
          (!status || change.status === status) &&
          `${change.record.name} ${change.record.code} ${change.proposed_by_name}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [api.records, search, status],
  );
  const selected = api.records.find((change) => change.id === selectedId);
  async function decide(action: 'approve' | 'reject') {
    if (!selected) return;
    setClickedAction(action);
    if (action === 'reject' && !note.trim()) {
      api.setError('Enter a review note before rejecting this school.');
      setClickedAction(null);
      return;
    }
    setNotice('');
    const saved = await api.run(() =>
      adminConfigurationApi.reviewChange(selected.id, action, note.trim()),
    );
    setClickedAction(null);
    if (!saved) return;
    setNotice(
      action === 'approve'
        ? `${selected.record.name} was approved and is now available across the system.`
        : `${selected.record.name} was rejected. The administrator has been notified.`,
    );
    api.reload();
    notifyNotificationsChanged();
    window.dispatchEvent(
      new CustomEvent('greenhill:records-changed', {
        detail: { path: '/api/configuration/workspace/' },
      }),
    );
    setSelectedId(undefined);
    setNote('');
  }
  return (
    <DashboardPageLayout
      showHeader={showHeader}
      eyebrow="Chief Financial Officer / Approvals"
      title="School approvals"
      description="Review schools submitted by the system administrator. Approved schools become available throughout GreenHill."
      className={`cfo-approvals-page ${showHeader ? '' : '!p-0'}`}
      controls={
        <div className="flex flex-wrap gap-2">
          {onBackToApproval && (
            <button
              type="button"
              className="secondary-button !inline-flex items-center gap-2"
              onClick={onBackToApproval}
            >
              <LuArrowLeft aria-hidden="true" /> Back to Approval
            </button>
          )}
          <button
            type="button"
            className="cfo-school-refresh-button cfo-refresh-button secondary-button !inline-flex items-center gap-2 disabled:opacity-50"
            disabled={api.busy || api.loading}
            onClick={api.reload}
          >
            <LuRefreshCw aria-hidden="true" /> Refresh
          </button>
        </div>
      }
    >
      {!showHeader && (
        <div className="flex justify-end">
          <button
            type="button"
            className="cfo-school-refresh-button cfo-refresh-button secondary-button !inline-flex items-center gap-2 disabled:opacity-50"
            disabled={api.busy || api.loading}
            onClick={api.reload}
          >
            <LuRefreshCw aria-hidden="true" /> Refresh
          </button>
        </div>
      )}
      <div className="cfo-approval-tabs" aria-label="Approval type">
        <button type="button" aria-current="page" className="cfo-approval-tab" onClick={onOpenSchools}>School approvals</button>
        <button type="button" className="cfo-approval-tab" onClick={onOpenConfigurations}>Configuration approvals</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Awaiting review', value: 'Pending review', icon: LuClock },
          { label: 'Approved', value: 'Approved', icon: LuCheck },
          { label: 'Rejected', value: 'Rejected', icon: LuX },
        ].map(({ label, value, icon: Icon }) => (
          <button
            type="button"
            key={value}
            aria-pressed={status === value}
            onClick={() => setStatus(value)}
            className={`flex items-center gap-4 rounded-xl border bg-panel p-5 text-left ${status === value ? 'border-accent' : 'border-line'}`}
          >
            <Icon className="text-accent" size={24} aria-hidden="true" />
            <span>
              <span className="block text-sm text-muted">{label}</span>
              <strong className="text-2xl">
                {api.loading ? '—' : api.records.filter((change) => change.status === value).length}
              </strong>
            </span>
          </button>
        ))}
      </div>
      {notice && (
        <p role="status" className="rounded-xl border border-line bg-panel p-4 text-sm">
          {notice}
        </p>
      )}
      {api.error && (
        <p
          role="alert"
          className="rounded-xl border border-red-300 bg-panel p-4 text-sm text-red-600 dark:text-red-300"
        >
          {api.error}
        </p>
      )}
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)]">
        <section
          className="min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-5"
          aria-label="School submissions"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-lg font-semibold">School submissions</h2>
            <span className="text-xs text-muted">{visible.length} schools</span>
          </div>
          <label className="mb-4 flex items-center gap-2 rounded-lg border border-line bg-surface px-3">
            <LuSearch aria-hidden="true" />
            <input
              aria-label="Search school submissions"
              className="min-h-10 min-w-0 w-full bg-transparent text-sm"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="School name, code or added by"
            />
          </label>
          <label className="mb-4 flex items-center gap-3 text-sm">
            Status
            <select
              aria-label="Filter school status"
              className="min-h-10 min-w-0 rounded-lg border border-line bg-surface px-3"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">All decisions</option>
              <option>Pending review</option>
              <option>Approved</option>
              <option>Rejected</option>
            </select>
          </label>
          {api.loading && (
            <p role="status" className="text-sm text-muted">
              Loading school submissions…
            </p>
          )}
          {!api.loading && !api.error && !visible.length && (
            <div className="py-10 text-center">
              <LuBuilding2 size={32} className="mx-auto mb-3 text-muted" aria-hidden="true" />
              <h3 className="text-sm font-semibold">No schools match this view</h3>
              <p className="text-sm text-muted">
                School registrations sent for your approval will appear here.
              </p>
            </div>
          )}
          <div className="grid gap-3">
            {visible.map((change) => (
              <button
                type="button"
                key={change.id}
                onClick={() => {
                  setSelectedId(change.id);
                  setNote('');
                  setClickedAction(null);
                }}
                aria-pressed={selectedId === change.id}
                className={`w-full rounded-lg border p-4 text-left ${selectedId === change.id ? 'border-accent bg-surface' : 'border-line bg-panel'}`}
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <strong className="break-words text-sm">{change.record.name}</strong>
                  <span className="text-xs text-muted">{change.status}</span>
                </div>
                <p className="mb-2 mt-1 text-xs text-muted">
                  {change.record.code} · Effective {change.effective}
                </p>
                <p className="m-0 break-words text-xs">Added by {change.proposed_by_name}</p>
              </button>
            ))}
          </div>
        </section>
        <section
          aria-label="School review details"
          className="min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-5"
        >
          {!selected ? (
            <div className="py-12 text-center">
              <LuBuilding2 className="mx-auto mb-3 text-accent" size={36} aria-hidden="true" />
              <h2 className="text-lg font-semibold">Review a school</h2>
              <p className="text-sm text-muted">
                Select a submission to see its registration details and make a decision.
              </p>
            </div>
          ) : (
            <>
              <h2 className="m-0 break-words text-lg font-semibold">{selected.record.name}</h2>
              <p className="mt-2 text-sm text-muted">
                {selected.status} · {selected.approval_route}
              </p>
              <dl className="my-5 grid gap-4 sm:grid-cols-2">
                {Object.entries({
                  'School code': selected.record.code,
                  'Added by': selected.proposed_by_name,
                  'Head of school': selected.record.owner,
                  'Effective date': selected.effective,
                  'Delivery address': selected.record.value,
                  'School phone': selected.record.details?.phone,
                  'Reason for change': selected.reason,
                  'Decision by': selected.reviewed_by_name,
                  'Decision note': selected.review_note,
                })
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div
                      key={label}
                      className={
                        label === 'Delivery address' || label.endsWith('note')
                          ? 'sm:col-span-2'
                          : ''
                      }
                    >
                      <dt className="mb-1 text-xs text-muted">{label}</dt>
                      <dd className="m-0 whitespace-pre-wrap break-words text-sm">
                        {String(value)}
                      </dd>
                    </div>
                  ))}
              </dl>
              {selected.status === 'Pending review' ? (
                <div className="border-t border-line pt-5">
                  <label className="grid gap-2 text-sm">
                    Review note
                    <textarea
                      rows={4}
                      disabled={api.busy}
                      className="w-full min-w-0 rounded-lg border border-line bg-surface p-3"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="Required when rejecting. Explain what needs to change."
                    />
                  </label>
                  <p className="text-xs text-muted">
                    Approval makes this school available to users. Rejection sends your reason back
                    to the administrator.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      className={`cfo-review-action ${clickedAction === 'approve' ? 'is-clicked' : ''}`}
                      disabled={api.busy}
                      onClick={() => void decide('approve')}
                    >
                      <LuCheck aria-hidden="true" /> {api.busy ? 'Saving…' : 'Approve school'}
                    </button>
                    <button
                      type="button"
                      className={`cfo-review-action cfo-review-action--reject ${clickedAction === 'reject' ? 'is-clicked' : ''}`}
                      disabled={api.busy}
                      onClick={() => void decide('reject')}
                    >
                      <LuX aria-hidden="true" /> Reject school
                    </button>
                  </div>
                </div>
              ) : (
                <p className="rounded-lg border border-line bg-surface p-3 text-sm text-muted">
                  {`Decision recorded by ${selected.reviewed_by_name || 'the assigned approver'}.`}
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </DashboardPageLayout>
  );
}
