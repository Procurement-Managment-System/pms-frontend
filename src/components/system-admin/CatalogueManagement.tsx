import type { CataloguePreviewRow } from './CataloguePreviewItem.tsx';
import { CatalogueGroupedRows as GroupedRows } from './CatalogueGroupedRows.tsx';
import { CatalogueAdminWorkspace } from './catalogue-admin/CatalogueAdminWorkspace.tsx';
import type { CatalogueCategory, ReviewerCategoryOption } from './catalogue-admin/types.ts';
import {
  CatalogueDeleteDialog,
  type CatalogueDeleteTarget,
} from './catalogue-admin/CatalogueDeleteDialog.tsx';
import { useEffect, useState } from 'react';
import { catalogueCategories } from '../../utils/catalogueCategories.ts';
import { request } from '../../api/client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import { adminConfigurationApi } from '../../api/settings/systemSettings.ts';
import { notifyNotificationsChanged } from '../../api/activity/notifications.ts';
import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';
import { accessProfileForRoles } from '../../access/roleProfiles.ts';
import {
  LuCheck,
  LuClock3,
  LuCornerUpLeft,
  LuDownload,
  LuFileText,
  LuRefreshCw,
  LuX,
} from 'react-icons/lu';
import './catalogueApprovalStatus.css';
import { FinanceAlert } from '../finance/FinanceAlert.tsx';
import { FinanceStatusBadge } from '../finance/FinanceStatusBadge.tsx';
import { SearchInput, Select, Textarea } from '../../design-system/index.ts';

type Row = CataloguePreviewRow;
type Submission = {
  id: number;
  status: string;
  rows: Row[];
  source_name: string;
  submitted_by: string;
  reviewed_by: string | null;
  review_note: string;
  submission_type?: 'catalogue_change' | 'requester_suggestion';
  can_review: boolean;
  has_file: boolean;
  revision_of?: number | null;
  created_at?: string;
  reviewed_at?: string | null;
};
type Item = Row & { id: number };
const emptyRow = (): Row => ({ category: '', name: '', type: 'goods', description: '', code: '' });
const endpoint = '/api/catalogue/submissions/';
const sentNotice = 'Sent to Finance.';
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'The catalogue could not be updated.';

export function CatalogueManagement({
  review = false,
  financeVariant = false,
  onAddCategory,
  onEditCategory,
}: {
  review?: boolean;
  financeVariant?: boolean;
  onAddCategory?: () => void;
  onEditCategory?: (name: string) => void;
}) {
  const session = useCurrentSessionUser();
  const canDeleteCategory = accessProfileForRoles(session?.roles ?? [])?.id === 'system-admin';
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<CatalogueCategory[]>([]);
  const [reviewerCategories, setReviewerCategories] = useState<ReviewerCategoryOption[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [importReport, setImportReport] = useState<string[]>([]);
  const [actionError, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadResult, setLoadResult] = useState<{ review: boolean; revision: number; error: string }>();
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [reviewRows, setReviewRows] = useState<Record<number, Row[]>>({});
  const [revision, setRevision] = useState(0);
  const [revisionOf, setRevisionOf] = useState<number>();
  const [deleteTarget, setDeleteTarget] = useState<CatalogueDeleteTarget>();
  const [reviewId, setReviewId] = useState<number>();
  const [reviewStatus, setReviewStatus] = useState('Pending');
  const [reviewSearch, setReviewSearch] = useState('');
  const [reviewPage, setReviewPage] = useState(1);
  const loading = loadResult?.review !== review || loadResult.revision !== revision;
  const error = actionError || (loading ? '' : loadResult.error);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      try {
        const records = await listRecords<Submission>(endpoint, signal);
        if (signal.aborted) return;
        setSubmissions(records);
        if (review && financeVariant) {
          setReviewerCategories(await listRecords<ReviewerCategoryOption>('/api/catalogue/reviewer-categories/', signal));
        }
        if (!review) {
          const [loaded, approvedCategories, reviewerCategoryOptions] = await Promise.all([
            listRecords<Item>('/api/catalogue/items/', signal),
            listRecords<CatalogueCategory>('/api/frontend/categories/', signal),
            listRecords<ReviewerCategoryOption>('/api/organisation-structure/reviewer-categories/', signal),
          ]);
          if (signal.aborted) return;
          setItems(loaded);
          setCategories(approvedCategories.filter((category) => category.status === 'Active'));
          setReviewerCategories(reviewerCategoryOptions);
        }
        setLoadResult({ review, revision, error: '' });
      } catch (reason) {
        if (!signal.aborted) setLoadResult({ review, revision, error: errorText(reason) });
      }
    }

    void load();
    return () => controller.abort();
  }, [review, financeVariant, revision]);

  useEffect(() => {
    if (!review) return;
    const refresh = () => {
      if (!busy) {
        setError('');
        setRevision((value) => value + 1);
      }
    };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [review, busy]);

  async function preview(upload: File, update = updateExisting) {
    setRevisionOf(undefined);
    setImportReport([]);
    setBusy(true);
    setError('');
    setNotice('');
    setRows([]);
    setFile(null);
    try {
      const body = new FormData();
      body.set('file', upload);
      body.set('action', 'preview');
      body.set('update_existing', String(update));
      const response = await request<{ rows: Row[]; import_report?: string[] }>(endpoint, {
        method: 'POST',
        body,
      });
      setRows(response.rows);
      setImportReport(response.import_report ?? []);
      setFile(upload);
      if (!response.rows.length) {
        setNotice((response.import_report ?? ['No new items to send for approval.']).join(' '));
      }
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  function deleteCategory(name: string) {
    const category = categories.find((entry) => entry.name === name);
    if (!category || !canDeleteCategory || busy) return;
    setDeleteTarget({ kind: 'category', category });
  }
  async function removeCategory(category: CatalogueCategory) {
    const { name } = category;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(`/api/frontend/categories/${encodeURIComponent(category.id)}/`, {
        method: 'DELETE',
      });
      setNotice(`"${name}" deleted.`);
      for (const path of [
        '/api/catalogue/items/',
        '/api/frontend/catalogue/',
        '/api/frontend/categories/',
      ]) {
        window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path } }));
      }
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  async function startItem(categoryName = '') {
    setRevisionOf(undefined);
    setBusy(true);
    setError('');
    try {
      const preview = await adminConfigurationApi.previewCode('item');
      const category = categories.find((category) => category.name === categoryName);
      setRows([
        {
          ...emptyRow(),
          category: categoryName,
          code: preview.code,
          type: category?.type.toLowerCase() || 'goods',
        },
      ]);
      setFile(null);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  function editItem(item: Item) {
    setRevisionOf(undefined);
    setImportReport([]);
    setFile(null);
    setRows([{ ...item, item_id: item.id }]);
  }
  function cancelRows() {
    setRows([]);
    setFile(null);
    setRevisionOf(undefined);
    setImportReport([]);
  }
  function deleteItem(item: Item) {
    if (!canDeleteCategory || busy) return;
    setDeleteTarget({ kind: 'item', item });
  }
  async function removeItem(item: Item) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(`/api/catalogue/items/${encodeURIComponent(String(item.id))}/`, {
        method: 'DELETE',
      });
      setNotice(`"${item.name}" deleted.`);
      for (const path of [
        '/api/catalogue/items/',
        '/api/frontend/catalogue/',
        '/api/frontend/categories/',
      ]) {
        window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path } }));
      }
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  async function correctSubmission(submission: Submission) {
    setBusy(true);
    setError('');
    try {
      const response = await request<{ rows: Row[] }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          action: 'preview',
          rows: submission.rows.map((row) => ({ ...row, code: row.item_id ? row.code : '' })),
        }),
      });
      setRows(response.rows);
      setFile(null);
      setImportReport([]);
      setRevisionOf(submission.id);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    setBusy(true);
    setError('');
    try {
      const body = new FormData();
      body.set('rows', JSON.stringify(rows));
      if (file) {
        body.set('file', file);
        body.set('update_existing', String(updateExisting));
      }
      if (revisionOf) body.set('revision_of', String(revisionOf));
      const saved = await request<{ status: string; import_report?: string[] }>(endpoint, {
        method: 'POST',
        body,
      });
      setImportReport(saved.import_report ?? []);
      setRows([]);
      setFile(null);
      setRevisionOf(undefined);
      setNotice(
        saved.status === 'No new items'
          ? (saved.import_report ?? ['No new items to send for approval.']).join(' ')
          : sentNotice,
      );
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  async function decide(id: number, decision: 'approve' | 'reject' | 'return') {
    setBusy(true);
    setError('');
    try {
      const submission = submissions.find((entry) => entry.id === id);
      const payload = {
        decision,
        note: notes[id] || '',
        ...(submission?.submission_type === 'requester_suggestion'
          ? { rows: reviewRows[id] ?? submission.rows }
          : {}),
      };
      await request(`${endpoint}${id}/review/`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setNotice(
        decision === 'approve'
          ? 'Approved.'
          : decision === 'return'
            ? 'Returned for changes.'
            : 'Rejected.',
      );
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', { detail: { path: '/api/catalogue/items/' } }),
      );
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/frontend/categories/' },
        }),
      );
      notifyNotificationsChanged();
      setReviewPage(1);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  async function download(submission: Submission) {
    try {
      const blob = await request<Blob>(`${endpoint}${submission.id}/source/`, {}, false, 'blob');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = submission.source_name;
      link.click();
      URL.revokeObjectURL(url);
    } catch (reason) {
      setError(errorText(reason));
    }
  }
  if (review) {
    const visible = submissions.filter(
      (item) =>
        (!reviewStatus || item.status === reviewStatus) &&
        `${item.id} ${item.source_name} ${item.submitted_by} ${item.rows.map((row) => `${catalogueCategories(row).join(' ')} ${row.name}`).join(' ')}`
          .toLowerCase()
          .includes(reviewSearch.toLowerCase()),
    );
    const current = visible.find((item) => item.id === reviewId) ?? visible[0];
    const currentRows = current ? reviewRows[current.id] ?? current.rows : [];
    const suggestionNeedsRouting = current?.submission_type === 'requester_suggestion';
    const suggestionReviewerCategory = new Set(currentRows.map((row) => row.reviewer_category).filter(Boolean));
    const suggestionRouteId = suggestionReviewerCategory.size === 1 ? [...suggestionReviewerCategory][0] ?? '' : '';
    const suggestionRoutingReady = !suggestionNeedsRouting || Boolean(suggestionRouteId) && currentRows.every((row) =>
      Boolean(row.procurement_class || row.classification_depends_on_use),
    );
    const updateCurrentRow = (index: number, patch: Partial<Row>) => {
      if (!current) return;
      setReviewRows((records) => {
        const rows = [...(records[current.id] ?? current.rows)];
        rows[index] = { ...rows[index], ...patch };
        return { ...records, [current.id]: rows };
      });
    };
    const pages = Math.max(1, Math.ceil((current?.rows.length || 0) / 20));
    return (
      <section aria-label="Catalogue Finance approvals" className="grid min-w-0 gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-lg font-semibold">Catalogue and item approvals</h2>
            <p className="mt-1 text-sm text-muted">Review catalogue changes.</p>
          </div>
          <button
            type="button"
            className="refresh-action-button"
            disabled={busy || loading}
            onClick={() => { setError(''); setRevision((value) => value + 1); }}
          >
            <LuRefreshCw aria-hidden="true" />
            Refresh
          </button>
        </header>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {['Pending', 'Approved', 'Rejected', 'Returned'].map((value) => (
            <button
              type="button"
              key={value}
              data-status={value}
              aria-pressed={reviewStatus === value}
              aria-label={
                financeVariant
                  ? `Show ${value === 'Pending' ? 'awaiting Finance' : value.toLowerCase()} catalogue submissions`
                  : undefined
              }
              onClick={() => setReviewStatus(value)}
              className="catalogue-approval-status-card"
            >
              <span className="min-w-0">
                <span className="block text-sm">
                  {value === 'Pending' ? 'Awaiting Finance' : value}
                </span>
                <strong className="mt-2 block text-2xl font-semibold">
                  {loading ? '—' : submissions.filter((item) => item.status === value).length}
                </strong>
              </span>
              <span className="catalogue-approval-status-icon" aria-hidden="true">
                {value === 'Pending' ? (
                  <LuClock3 size={21} />
                ) : value === 'Approved' ? (
                  <LuCheck size={21} />
                ) : value === 'Rejected' ? (
                  <LuX size={21} />
                ) : (
                  <LuCornerUpLeft size={21} />
                )}
              </span>
            </button>
          ))}
        </div>
        {error && financeVariant && <FinanceAlert tone="error">{error}</FinanceAlert>}
        {error && !financeVariant && (
          <p
            role="alert"
            className="rounded-lg border border-red-300 bg-panel p-3 text-sm text-red-600 dark:text-red-300"
          >
            {error}
          </p>
        )}
        {notice && financeVariant && <FinanceAlert tone="success">{notice}</FinanceAlert>}
        {notice && !financeVariant && (
          <p role="status" className="rounded-lg border border-line bg-panel p-3 text-sm">
            {notice}
          </p>
        )}
        <div className="grid min-w-0 items-stretch gap-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <section
            aria-label="Catalogue submissions"
            className="min-w-0 rounded-xl border border-line bg-panel p-4"
          >
            <div className="min-w-0">
              <SearchInput
                value={reviewSearch}
                onValueChange={setReviewSearch}
                placeholder="Document, item, category or added by"
                aria-label="Search catalogue submissions"
              />
            </div>
            <label className="mb-4 flex flex-wrap items-center gap-2 text-sm">
              Status
              <Select
                aria-label="Catalogue approval status"
                value={reviewStatus}
                onChange={(event) => setReviewStatus(event.target.value)}
              >
                <option value="">All submissions</option>
                <option>Pending</option>
                <option>Approved</option>
                <option>Rejected</option>
                <option>Returned</option>
              </Select>
            </label>
            {loading && (
              <p role="status" className="text-sm text-muted">
                Loading submissions…
              </p>
            )}
            {!loading && !visible.length && (
              <div className="py-10 text-center">
                <LuFileText className="mx-auto mb-3 text-accent" size={32} aria-hidden="true" />
                <h3 className="text-sm font-semibold">No matching submissions</h3>
                <p className="text-sm text-muted">
                  Documents and items sent to Finance will appear here.
                </p>
              </div>
            )}
            <div className="grid gap-3">
              {visible.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  disabled={busy}
                  aria-current={current?.id === item.id ? 'true' : undefined}
                  onClick={() => {
                    setReviewId(item.id);
                    setReviewPage(1);
                  }}
                  className={`min-w-0 rounded-lg border p-4 text-left ${current?.id === item.id ? 'border-accent bg-surface' : 'border-line bg-panel'}`}
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <strong className="break-all text-sm">
                      {item.source_name || 'Manual entry'}
                    </strong>
                    {financeVariant ? (
                      <FinanceStatusBadge status={item.status} />
                    ) : (
                      <span className="text-xs text-muted">{item.status}</span>
                    )}
                  </div>
                  <p className="mb-1 mt-2 text-xs text-muted">
                    #{item.id} · {item.rows.filter((row) => row.name).length} items ·{' '}
                    {new Set(item.rows.flatMap(catalogueCategories)).size} categories
                  </p>
                  <p className="m-0 break-words text-xs">Added by {item.submitted_by}</p>
                </button>
              ))}
            </div>
          </section>
          <section
            aria-label="Catalogue review details"
            className="min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-5"
          >
            {!current ? (
              <div className="py-12 text-center">
                <LuFileText className="mx-auto mb-3 text-accent" size={36} aria-hidden="true" />
                <h3 className="text-lg font-semibold">Review a submission</h3>
                <p className="text-sm text-muted">
                  Select an upload or manual entry to inspect its categories and items.
                </p>
              </div>
            ) : (
              <>
                <h3 className="m-0 break-all text-lg font-semibold">
                  {current.source_name || 'Manual entry'}
                </h3>
                <p className="mt-2 text-sm text-muted">
                  Submission #{current.id} · {current.status}
                </p>
                <dl className="my-5 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted">Added by</dt>
                    <dd className="m-0 break-words">{current.submitted_by}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Submitted</dt>
                    <dd className="m-0">
                      {current.created_at
                        ? new Date(current.created_at).toLocaleString('en-GB', {
                            timeZone: 'Africa/Kampala',
                          }) + ' EAT'
                        : '—'}
                    </dd>
                  </div>
                  {current.reviewed_by && (
                    <div>
                      <dt className="text-xs text-muted">Reviewed by</dt>
                      <dd className="m-0">{current.reviewed_by}</dd>
                    </div>
                  )}
                </dl>
                {current.has_file && (
                  <button
                    type="button"
                    className="mb-4 inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm"
                    onClick={() => void download(current)}
                  >
                    <LuDownload aria-hidden="true" />
                    Download submitted document
                  </button>
                )}
                {current.can_review ? (
                  <div className="mb-5 rounded-xl border border-accent bg-accent/5 p-4">
                    <label className="grid gap-2 text-sm">
                      Review note
                      <Textarea
                        maxLength={5000}
                        rows={4}
                        disabled={busy}
                        value={notes[current.id] || ''}
                        onChange={(event) =>
                          setNotes((value) => ({ ...value, [current.id]: event.target.value }))
                        }
                        placeholder="Required for rejection or return. Explain what should be corrected."
                        className="w-full min-w-0"
                      />
                    </label>
                    <p className="text-xs text-muted">
                      {suggestionNeedsRouting
                        ? 'Choose one reviewer category for this suggested catalogue category, then classify each item. The reviewer category selects the shared review team; it does not assign individual people.'
                        : 'Approval publishes all items and categories together. Return requests corrections; rejection closes the submission.'}
                    </p>
                    {suggestionNeedsRouting && (
                      <div className="my-4 grid gap-3">
                        <label className="grid gap-1 text-sm">
                          Reviewer category for {currentRows[0]?.category || 'this category'}
                          <Select required aria-label="Reviewer category for suggested category" value={suggestionRouteId} onChange={(event) => {
                            const id = event.target.value ? Number(event.target.value) : null;
                            const selected = reviewerCategories.find((candidate) => candidate.id === id);
                            setReviewRows((records) => ({
                              ...records,
                              [current.id]: currentRows.map((row) => ({
                                ...row,
                                reviewer_category: id,
                                reviewer_category_name: selected?.name ?? null,
                                reviewer_category_label: '',
                              })),
                            }));
                          }}>
                            <option value="">Choose a reviewer category</option>
                            {reviewerCategories.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
                          </Select>
                        </label>
                        {currentRows.map((row, index) => (
                          <article key={`${row.code}-${index}`} className="grid gap-3 rounded-lg border border-line bg-surface p-3 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <strong className="text-sm">{row.name}</strong>
                              <p className="m-0 text-xs text-muted">{catalogueCategories(row).join(' · ')} · {row.type === 'services' ? 'Service' : 'Goods'}</p>
                            </div>
                            <label className="grid gap-1 text-sm">
                              Procurement classification
                              <Select aria-label={`Procurement classification for ${row.name}`} value={row.classification_depends_on_use ? 'depends_on_use' : row.procurement_class ?? ''} onChange={(event) => updateCurrentRow(index, event.target.value === 'depends_on_use'
                                ? { procurement_class: '', classification_depends_on_use: true }
                                : { procurement_class: event.target.value as Row['procurement_class'], classification_depends_on_use: false })}>
                                <option value="">Choose a classification</option>
                                <option value="academic">Academic</option>
                                <option value="non_academic">Non-academic</option>
                                <option value="shop_services">Shop services</option>
                                <option value="depends_on_use">Depends on how it is used</option>
                              </Select>
                            </label>
                          </article>
                        ))}
                        {!reviewerCategories.length && <p className="m-0 text-sm text-amber-700">No reviewer categories are configured yet. Ask System Admin to set one up before approving this suggestion.</p>}
                      </div>
                    )}
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={busy || !suggestionRoutingReady}
                        className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm text-white disabled:opacity-50"
                        onClick={() => void decide(current.id, 'approve')}
                      >
                        <LuCheck aria-hidden="true" />
                        {busy ? 'Saving…' : 'Approve and publish'}
                      </button>
                      <button
                        type="button"
                        disabled={busy || !notes[current.id]?.trim()}
                        className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm text-red-600 disabled:opacity-50 dark:text-red-300"
                        onClick={() => void decide(current.id, 'reject')}
                      >
                        <LuX aria-hidden="true" />
                        Reject submission
                      </button>
                      <button
                        type="button"
                        disabled={busy || !notes[current.id]?.trim()}
                        className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm text-accent disabled:opacity-50"
                        onClick={() => void decide(current.id, 'return')}
                      >
                        Return for correction
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-muted">
                    {current.status === 'Pending'
                      ? 'An independent Finance reviewer must decide this submission.'
                      : 'This decision has been recorded.'}
                  </p>
                )}
                <GroupedRows rows={currentRows.slice((reviewPage - 1) * 20, reviewPage * 20)} />
                {pages > 1 && (
                  <nav
                    aria-label="Catalogue review pages"
                    className="mt-4 flex flex-wrap items-center gap-3 text-sm"
                  >
                    <button
                      type="button"
                      disabled={reviewPage === 1}
                      onClick={() => setReviewPage((value) => value - 1)}
                    >
                      Previous items
                    </button>
                    <span>
                      Page {reviewPage} of {pages} · {current.rows.length} rows
                    </span>
                    <button
                      type="button"
                      disabled={reviewPage === pages}
                      onClick={() => setReviewPage((value) => value + 1)}
                    >
                      Next items
                    </button>
                  </nav>
                )}
                {current.review_note && (
                  <p className="mt-4 whitespace-pre-wrap rounded-lg border border-line bg-surface p-3 text-sm">
                    Decision note: {current.review_note}
                  </p>
                )}
              </>
            )}
          </section>
        </div>
      </section>
    );
  }
  return (
    <>
      <CatalogueAdminWorkspace
        items={items}
        categories={categories}
        reviewerCategories={reviewerCategories}
        submissions={submissions}
        loading={loading}
        busy={busy}
        rows={rows}
        fileName={file?.name}
        revisionOf={revisionOf}
        importReport={importReport}
        updateExisting={updateExisting}
        error={error}
        notice={
          notice === sentNotice
            ? [
                'Sent to Finance. Awaiting approval.',
                ...importReport.filter((message) => message.startsWith('Skipped ')),
              ].join(' ')
            : notice
        }
        canDelete={canDeleteCategory}
        onDismissError={() => setError('')}
        onDismissNotice={() => setNotice('')}
        onRefresh={() => { setError(''); setRevision((value) => value + 1); }}
        onUpdateExisting={(value) => {
          setUpdateExisting(value);
          if (file) void preview(file, value);
        }}
        onFile={(upload) => void preview(upload)}
        onAddItem={(category) => void startItem(category)}
        onEditItem={editItem}
        onDeleteItem={deleteItem}
        onAddCategory={onAddCategory}
        onEditCategory={onEditCategory}
        onDeleteCategory={deleteCategory}
        onCorrect={(submission) => void correctSubmission(submission)}
        onDownload={(submission) => void download(submission)}
        onRowsChange={setRows}
        onNewRow={emptyRow}
        onCancelRows={cancelRows}
        onSend={() => void send()}
      />
      {deleteTarget && (
        <CatalogueDeleteDialog
          target={deleteTarget}
          items={items}
          onCancel={() => setDeleteTarget(undefined)}
          onConfirm={async () => {
            if (deleteTarget.kind === 'item') await removeItem(deleteTarget.item);
            else await removeCategory(deleteTarget.category);
            setDeleteTarget(undefined);
          }}
        />
      )}
    </>
  );
}
