import { useEffect, useState } from 'react';
import { LuClipboardList, LuClock, LuTriangleAlert, LuLayers } from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import StatCard from '../components/Requests/StatCard.tsx';
import FilterCard from '../components/Requests/FilterCard.tsx';
import DraftsTable from '../components/Requests/Draftstable.tsx';
import { Calendar } from '../components/admin-dashboard/Calendar.tsx';
import { requisitionService } from '../api/requisitions/RequisitionService.ts';
import { formatDate } from '../lib/format/index.ts';

interface DraftsPageProps {
  submitService?: Pick<typeof requisitionService, 'submit'>;
  onEditDraft: (draftId: number) => void;
  alignFiltersForRole?: boolean;
}

export default function DraftsPage({ onEditDraft, alignFiltersForRole = false, submitService = requisitionService }: DraftsPageProps) {
  const [drafts, setDrafts] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);
  const [refreshSuccess, setRefreshSuccess] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Draft'>('All');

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

  const submitDraft = async (draft: RequisitionRecord) => {
    if (!window.confirm(`Submit '${draft.title || `Draft ${draft.id}`}' for approval?`)) return;
    setSubmittingId(draft.id);
    setError('');
    setRefreshSuccess('');
    try {
      await submitService.submit(draft.id);
      setDrafts((current) => current.filter((item) => item.id !== draft.id));
      setRefreshSuccess('Requisition submitted successfully. It is now available in Requests.');
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/requisitions/' },
        }),
      );
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'Draft could not be submitted.');
    } finally {
      setSubmittingId(null);
    }
  };

  const filteredDrafts = drafts.filter((draft) => {
    const updatedDate = draft.updated_at.slice(0, 10);
    return (
      (statusFilter === 'All' || draft.status === statusFilter.toUpperCase()) &&
      (!fromDate || updatedDate >= fromDate) &&
      (!toDate || updatedDate <= toDate)
    );
  });
  const itemCount = filteredDrafts.reduce((total, draft) => total + draft.items.length, 0);
  const recentDraft = filteredDrafts[0];
  const refreshDrafts = () => {
    setRefreshSuccess('');
    setRevision((current) => current + 1);
  };

  return (
    <div className={`dashboard-page drafts-page ${alignFiltersForRole ? 'role-filter-aligned' : ''}`}>
      {error && (
        <p
          role="alert"
          className="mb-3 rounded-lg border border-rose-500/20 bg-rose-500/10 p-4 text-rose-700 dark:text-rose-300"
        >
          {error}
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
      <div className="drafts-dashboard-layout">
        <div className="drafts-primary">
          <FilterCard
            fromDate={fromDate}
            toDate={toDate}
            status={statusFilter}
            onFromDateChange={setFromDate}
            onToDateChange={setToDate}
            onStatusChange={setStatusFilter}
            onReset={() => {
              setFromDate('');
              setToDate('');
              setStatusFilter('All');
            }}
          />
          <div className="drafts-stats">
            <StatCard
              title="Total drafts"
              value={filteredDrafts.length}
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
                recentDraft ? formatDate(recentDraft.updated_at) : '—'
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
          drafts={filteredDrafts}
          loading={loading}
          error={error}
          deletingId={deletingId}
          submittingId={submittingId}
          onRefresh={refreshDrafts}
          onEdit={onEditDraft}
          onDelete={(draft) => void deleteDraft(draft.id)}
          onSubmit={(draft) => void submitDraft(draft)}
        />
      </div>
    </div>
  );
}
