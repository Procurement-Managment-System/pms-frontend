import { useEffect, useState } from 'react';
import { LuClipboardList, LuClock, LuTriangleAlert, LuLayers } from 'react-icons/lu';
import StatCard from '../components/Requests/StatCard';
import FilterCard from '../components/Requests/FilterCard';
import DraftsTable from '../components/Requests/Draftstable';
import { Calendar } from '../components/dashboard/Calendar';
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

  const itemCount = drafts.reduce((total, draft) => total + draft.itemCount, 0);
  const recentDraft = drafts[0];

  return (
    <div className="dashboard-page drafts-page">
      {error && (
        <p
          role="alert"
          className="mb-3 rounded-lg border border-rose-500/20 bg-rose-500/10 p-4 text-rose-700 dark:text-rose-300"
        >
          {error}
        </p>
      )}
      <div className="drafts-dashboard-layout">
        <div className="drafts-primary">
          <FilterCard />
          <div className="drafts-stats">
            <StatCard
              title="Total drafts"
              value={drafts.length}
              icon={LuClipboardList}
              tone="purple"
            />
            <StatCard
              title="Emergency drafts"
              value={drafts.filter((draft) => draft.emergency).length}
              icon={LuTriangleAlert}
              tone="green"
            />
            <StatCard title="Items in drafts" value={itemCount} icon={LuLayers} tone="gold" />
            <StatCard
              title="Last saved"
              value={
                recentDraft ? new Date(recentDraft.lastUpdated).toLocaleDateString('en-GB') : '—'
              }
              icon={LuClock}
              tone="pink"
            />
          </div>
        </div>
        <div className="drafts-calendar">
          <Calendar />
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
    </div>
  );
}
