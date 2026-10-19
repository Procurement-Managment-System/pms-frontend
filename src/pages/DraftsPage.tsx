import { useEffect, useState } from 'react';
import { LuCircleCheck, LuClipboardList, LuClock, LuX } from 'react-icons/lu';
import StatCard from '../components/Requests/StatCard';
import FilterCard from '../components/Requests/FilterCard';
import DraftsTable from '../components/Requests/Draftstable';
import { mockStats } from '../data/mockRequests';
import { deleteDraftSnapshot, loadDraftSnapshots, type StoredDraft } from '../data/draftStorage';

// Render inside the existing General User layout (sidebar + header) — do not re-create them here.
export default function DraftsPage({ ownerKey }: { ownerKey: string }) {
  const [drafts, setDrafts] = useState<StoredDraft[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    loadDraftSnapshots(ownerKey)
      .then((saved) => {
        if (active) {
          setDrafts(saved);
          setError('');
        }
      })
      .catch((reason: unknown) => {
        if (active)
          setError(reason instanceof Error ? reason.message : 'Saved drafts could not be loaded.');
      });
    return () => {
      active = false;
    };
  }, [ownerKey]);

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-300">{error}</p>}
      <FilterCard />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Requests" value={mockStats.total} icon={LuClipboardList} tone="purple" />
        <StatCard title="Approved Requests" value={mockStats.approved} icon={LuCircleCheck} tone="green" />
        <StatCard title="Pending Requests" value={mockStats.pending} icon={LuClock} tone="gold" />
        <StatCard title="Rejected Requests" value={mockStats.rejected} icon={LuX} tone="pink" />
      </div>
      <DraftsTable
        drafts={drafts}
        onEdit={(d) => window.location.assign(`/requests/new?draft=${d.apiId}`)}
        onDelete={(d) => {
          void deleteDraftSnapshot(d)
            .then(() => setDrafts((all) => all.filter((saved) => saved.apiId !== d.apiId)))
            .catch((reason: unknown) =>
              setError(reason instanceof Error ? reason.message : 'Draft could not be deleted.'),
            );
        }}
      />
    </div>
  );
}
