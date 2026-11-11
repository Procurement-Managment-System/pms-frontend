import { useEffect, useState, type FormEvent } from 'react';
import { LuLoaderCircle, LuX } from 'react-icons/lu';
import { request } from '../../api/client.ts';

type StaffMember = { id: number; full_name: string; username?: string };
type StaffResponse = StaffMember[] | { results?: StaffMember[] };

function staffList(payload: StaffResponse): StaffMember[] {
  const records = Array.isArray(payload) ? payload : payload.results ?? [];
  return records.filter((member) => Number.isFinite(member.id) && (member.full_name || member.username));
}

export function DelegationFormDialog({ onClose }: { onClose: () => void }) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [delegatorId, setDelegatorId] = useState('');
  const [delegateId, setDelegateId] = useState('');
  const [reason, setReason] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void request<StaffResponse>('/api/users/', { signal: controller.signal })
      .then((payload) => setStaff(staffList(payload)))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Users could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await request('/api/delegations/', {
        method: 'POST',
        body: JSON.stringify({
          delegator_id: Number(delegatorId),
          delegate_id: Number(delegateId),
          reason: reason.trim(),
          start_date: startDate,
          end_date: endDate,
        }),
      });
      setSaved(true);
      window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/delegations/' } }));
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'The delegation could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="delegation-dialog-title" className="w-full max-w-xl rounded-xl border border-line bg-panel p-5 shadow-2xl">
        <header className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-semibold text-muted">Approval queue</p>
            <h2 id="delegation-dialog-title" className="m-0 text-xl font-bold">Delegate approval</h2>
            <p className="mb-0 mt-1 text-xs text-muted">Assign a covering approver for a defined period.</p>
          </div>
          <button type="button" aria-label="Close delegation form" onClick={onClose} className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface"><LuX size={17} /></button>
        </header>
        {saved ? (
          <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            Delegation saved successfully.
            <div className="mt-4 flex justify-end"><button type="button" className="primary-button" onClick={onClose}>Done</button></div>
          </div>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="grid gap-4">
            {error && <p role="alert" className="m-0 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{error}</p>}
            <label className="grid gap-1.5 text-xs font-semibold text-content">Delegating user
              <select required value={delegatorId} onChange={(event) => setDelegatorId(event.target.value)} disabled={loading || staff.length === 0} className="h-10 rounded-md border border-line bg-panel px-3 font-normal">
                <option value="">{loading ? 'Loading users…' : 'Select a user'}</option>
                {staff.map((member) => <option key={member.id} value={member.id}>{member.full_name || member.username}</option>)}
              </select>
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-content">Covering user
              <select required value={delegateId} onChange={(event) => setDelegateId(event.target.value)} disabled={loading || staff.length === 0} className="h-10 rounded-md border border-line bg-panel px-3 font-normal">
                <option value="">{loading ? 'Loading users…' : 'Select a covering user'}</option>
                {staff.filter((member) => String(member.id) !== delegatorId).map((member) => <option key={member.id} value={member.id}>{member.full_name || member.username}</option>)}
              </select>
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-content">Reason for delegation
              <textarea required rows={3} value={reason} onChange={(event) => setReason(event.target.value)} className="resize-y rounded-md border border-line bg-panel px-3 py-2 font-normal" />
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-xs font-semibold text-content">Start date<input type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} className="h-10 rounded-md border border-line bg-panel px-3 font-normal" /></label>
              <label className="grid gap-1.5 text-xs font-semibold text-content">End date<input type="date" required min={startDate || undefined} value={endDate} onChange={(event) => setEndDate(event.target.value)} className="h-10 rounded-md border border-line bg-panel px-3 font-normal" /></label>
            </div>
            {!loading && staff.length === 0 && !error && <p role="status" className="m-0 text-xs text-muted">No eligible users are available.</p>}
            <footer className="flex justify-end gap-2 border-t border-line pt-4">
              <button type="button" onClick={onClose} className="secondary-button">Cancel</button>
              <button type="submit" disabled={loading || saving || !staff.length} className="primary-button inline-flex items-center gap-2">{saving && <LuLoaderCircle className="animate-spin" size={14} />}{saving ? 'Saving…' : 'Save delegation'}</button>
            </footer>
          </form>
        )}
      </section>
    </div>
  );
}
