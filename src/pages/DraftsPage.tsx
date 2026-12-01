import { useEffect, useState } from 'react';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import DraftsTable from '../components/Requests/Draftstable.tsx';
import { DashboardFrame } from '../design-system/index.ts';

interface DraftsPageProps {
  onEditDraft: (draftId: number, entry?: 'review') => void;
  canDelete?: boolean;
}

export default function DraftsPage({ onEditDraft, canDelete = true }: DraftsPageProps) {
  const [drafts, setDrafts] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);
  const [refreshSuccess, setRefreshSuccess] = useState('');

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;

    const loadDrafts = async () => {
      controller?.abort();
      const pending = new AbortController();
      controller = pending;
      setLoading(true);
      setError('');
      try {
        const records = await requisitionsApi.listDrafts(pending.signal);
        if (active) {
          setDrafts(records.filter((record) => record.status === 'DRAFT'));
          setError('');
          if (revision > 0) setRefreshSuccess('Drafts refreshed successfully.');
        }
      } catch (reason: unknown) {
        if (active && !pending.signal.aborted) {
          setDrafts([]);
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
  }, [revision]);

  const deleteDraft = async (draftId: number) => {
    if (!window.confirm('Delete this draft? This action cannot be undone.')) return;
    setDeletingId(draftId);
    setActionError('');
    try {
      await requisitionsApi.deleteDraft(draftId);
      setDrafts((current) => current.filter((draft) => draft.id !== draftId));
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/requisitions/' },
        }),
      );
    } catch (reason: unknown) {
      setActionError(reason instanceof Error ? reason.message : 'Draft could not be deleted.');
    } finally {
      setDeletingId(null);
    }
  };

  const refreshDrafts = () => {
    setActionError('');
    setRefreshSuccess('');
    setRevision((current) => current + 1);
  };

  return (
    <DashboardFrame title="My drafts" className="drafts-list-page">
      {actionError && (
        <p
          role="alert"
          className="mb-3 rounded-lg border border-rose-500/20 bg-rose-500/10 p-4 text-rose-700 dark:text-rose-300"
        >
          {actionError}
        </p>
      )}
      {refreshSuccess && (
        <p
          role="status"
          className="mb-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4 text-emerald-700 dark:text-emerald-300"
        >
          {refreshSuccess}
        </p>
      )}
      <DraftsTable
        drafts={drafts}
        loading={loading}
        error={error}
        deletingId={deletingId}
        onRefresh={refreshDrafts}
        onEdit={onEditDraft}
        onDelete={canDelete ? (draft) => void deleteDraft(draft.id) : undefined}
        onSubmit={(draft) => onEditDraft(draft.id, 'review')}
      />
    </DashboardFrame>
  );
}
