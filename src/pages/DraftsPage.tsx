import { useEffect, useState } from 'react';
import { LuClipboardList, LuClock, LuTriangleAlert, LuLayers } from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions';
import StatCard from '../components/Requests/StatCard';
import FilterCard from '../components/Requests/FilterCard';
import DraftsTable from '../components/Requests/Draftstable';
import { Calendar } from '../components/dashboard/Calendar';

interface DraftsPageProps {
  onEditDraft: (draftId: number) => void;
}

export default function DraftsPage({ onEditDraft }: DraftsPageProps) {
  const [drafts, setDrafts] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;

    const loadDrafts = async () => {
      controller?.abort();
      const pending = new AbortController();
      controller = pending;
      setLoading(true);
      try {
        const records = await requisitionsApi.listDrafts(pending.signal);
        if (active) {
          setDrafts(records.filter((record) => record.status === 'DRAFT'));
          setError('');
        }
      } catch (reason: unknown) {
        if (active && !pending.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'Saved drafts could not be loaded.');
        }
      } finally {
        if (active && !pending.signal.aborted) setLoading(false);
      }
    };

    const handleRecordsChanged = (event: Event) => {
      if ((event as CustomEvent<{ path: string }>).detail?.path === '/api/requisitions/')
        void loadDrafts();
    };

    void loadDrafts();
    window.addEventListener('greenhill:records-changed', handleRecordsChanged);
    return () => {
      active = false;
      controller?.abort();
      window.removeEventListener('greenhill:records-changed', handleRecordsChanged);
    };
  }, []);

  const deleteDraft = async (draftId: number) => {
    setDeletingId(draftId);
    setError('');
    try {
      await requisitionsApi.deleteDraft(draftId);
      setDrafts((current) => current.filter((draft) => draft.id !== draftId));
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/requisitions/' },
        }),
      );
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'Draft could not be deleted.');
    } finally {
      setDeletingId(null);
    }
  };

  const itemCount = drafts.reduce((total, draft) => total + draft.items.length, 0);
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
              value={drafts.filter((draft) => draft.is_emergency).length}
              icon={LuTriangleAlert}
              tone="green"
            />
            <StatCard title="Items in drafts" value={itemCount} icon={LuLayers} tone="gold" />
            <StatCard
              title="Last updated"
              value={
                recentDraft ? new Date(recentDraft.updated_at).toLocaleDateString('en-GB') : '—'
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
          loading={loading}
          deletingId={deletingId}
          onEdit={onEditDraft}
          onDelete={(draft) => void deleteDraft(draft.id)}
        />
      </div>
    </div>
  );
}
