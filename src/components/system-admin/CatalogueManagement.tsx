import { CataloguePreviewItem, type CataloguePreviewRow } from './CataloguePreviewItem.tsx';
import { useCallback, useEffect, useState } from 'react';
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
  LuPackage,
  LuPencil,
  LuRefreshCw,
  LuTrash2,
  LuX,
  LuWrench,
} from 'react-icons/lu';
import './catalogueApprovalStatus.css';
import { FinanceAlert } from '../finance/FinanceAlert.tsx';
import { FinanceStatusBadge } from '../finance/FinanceStatusBadge.tsx';
import { IconButton, PageHeader, SearchInput, Select, Textarea } from '../../design-system/index.ts';

type Row = CataloguePreviewRow;
type Submission = {
  id: number;
  status: string;
  rows: Row[];
  source_name: string;
  submitted_by: string;
  reviewed_by: string | null;
  review_note: string;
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

function GroupedRows({
  rows,
  onEdit,
  selectedCategory,
}: {
  rows: Row[];
  onEdit?: (row: Item) => void;
  selectedCategory?: string;
}) {
  return (
    <div className="grid gap-3">
      {[...new Set(rows.flatMap(catalogueCategories))]
        .filter((name) => !selectedCategory || name === selectedCategory)
        .map((category) => (
          <section key={category} className="min-w-0 rounded-lg border border-line p-3">
            <h4 className="break-words font-semibold">{category}</h4>
            <ul className="mt-2 grid gap-2">
              {rows
                .filter((row) => catalogueCategories(row).includes(category))
                .map((row, index) => (
                  <li key={index} className="flex min-w-0 flex-wrap justify-between gap-2 text-sm">
                    <span className="min-w-0 break-words">
                      {row.name || 'New category'}
                      {row.unit && <small className="block text-muted">Unit: {row.unit}</small>}
                      <small className="block text-muted">{row.school_types?.length ? row.school_types.join(' · ') : 'All schools'}</small>
                      {row.availability?.length ? <small className="block text-muted">{row.availability.map((scope) =>
                        `${scope.school_name || 'School-specific'}${scope.department_name ? ` · ${scope.department_name}` : ''}`).join('; ')}</small> : null}
                      {row.description && (
                        <details className="mt-1 text-muted">
                          <summary className="cursor-pointer">Source & description</summary>
                          <p className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-xs">
                            {row.description}
                          </p>
                        </details>
                      )}
                      {row.baseline && (
                        <small className="mt-1 block text-muted">
                          Current saved item: {row.baseline.name} · {row.baseline.category} ·{' '}
                          {row.baseline.type} · {row.baseline.code} ·{' '}
                          {row.baseline.is_active ? 'Active' : 'Inactive'}
                          {row.baseline.description ? ` · ${row.baseline.description}` : ''}
                        </small>
                      )}
                    </span>
                    <span className="min-w-0 break-all text-muted">
                      {row.code} · {row.type}
                      {row.item_id ? ' · Edit' : ''}
                      {row.is_active === false ? ' · Make inactive' : ''}
                    </span>
                    {onEdit && (
                      <button
                        type="button"
                        className="text-accent"
                        onClick={() => onEdit(row as Item)}
                      >
                        Edit item
                      </button>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        ))}
    </div>
  );
}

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
  const [categories, setCategories] = useState<{ id: string; name: string; type: string }[]>([]);
  const [selected, setSelected] = useState('');
  const [approvedView, setApprovedView] = useState<'categories' | 'catalogue'>('categories');
  const [categorySearch, setCategorySearch] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [itemType, setItemType] = useState('all');
  const [itemSort, setItemSort] = useState('name-asc');
  const [rows, setRows] = useState<Row[]>([]);
  const [previewPage, setPreviewPage] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [importReport, setImportReport] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [revision, setRevision] = useState(0);
  const [revisionOf, setRevisionOf] = useState<number>();
  const [reviewId, setReviewId] = useState<number>();
  const [reviewStatus, setReviewStatus] = useState('Pending');
  const [reviewSearch, setReviewSearch] = useState('');
  const [reviewPage, setReviewPage] = useState(1);
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const records = await listRecords<Submission>(endpoint);
      setSubmissions(records);
      if (!review) {
        const [loaded, approvedCategories] = await Promise.all([
          listRecords<Item>('/api/catalogue/items/'),
          listRecords<{ id: string; name: string; type: string; status: string }>('/api/frontend/categories/'),
        ]);
        setItems(loaded);
        setCategories(approvedCategories.filter((category) => category.status === 'Active'));
      }
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setLoading(false);
    }
  }, [review]);
  useEffect(() => {
    void load();
  }, [load, revision]);
  useEffect(() => {
    if (!review) return;
    const refresh = () => {
      if (!busy) void load();
    };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [review, busy, load]);

  const previewPages = Math.max(1, Math.ceil(rows.length / 20));
  useEffect(() => {
    if (previewPage > previewPages) setPreviewPage(previewPages);
  }, [previewPage, previewPages]);

  async function preview(upload: File) {
    setRevisionOf(undefined);
    setImportReport([]);
    setPreviewPage(1);
    setBusy(true);
    setError('');
    setNotice('');
    setRows([]);
    setFile(null);
    try {
      const body = new FormData();
      body.set('file', upload);
      body.set('action', 'preview');
      body.set('update_existing', String(updateExisting));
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
  async function deleteCategory(name: string) {
    const category = categories.find((entry) => entry.name === name);
    if (!category || !canDeleteCategory || busy) return;
    if (!window.confirm(`Delete "${name}" and its items? Shared items stay in their other categories.`)) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(`/api/frontend/categories/${encodeURIComponent(category.id)}/`, { method: 'DELETE' });
      if (selected === name) setSelected('');
      setNotice(`"${name}" deleted.`);
      for (const path of ['/api/catalogue/items/', '/api/frontend/catalogue/', '/api/frontend/categories/']) {
        window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path } }));
      }
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  async function startItem() {
    setRevisionOf(undefined);
    setPreviewPage(1);
    setBusy(true);
    setError('');
    try {
      const preview = await adminConfigurationApi.previewCode('item');
      const category = categories.find((category) => category.name === selected);
      setRows([
        {
          ...emptyRow(),
          category: selected,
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
      const saved = await request<{ status: string; import_report?: string[] }>(endpoint, { method: 'POST', body });
      setImportReport(saved.import_report ?? []);
      setRows([]);
      setFile(null);
      setRevisionOf(undefined);
      setNotice(saved.status === 'No new items'
        ? (saved.import_report ?? ['No new items to send for approval.']).join(' ')
        : sentNotice);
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
      await request(`${endpoint}${id}/review/`, {
        method: 'POST',
        body: JSON.stringify({ decision, note: notes[id] || '' }),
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
  const categoryNames = [
    ...new Set([
      ...categories.map((category) => category.name),
      ...items.flatMap(catalogueCategories),
    ]),
  ].sort();
  const visibleCategoryNames = categoryNames.filter((category) =>
    category.toLocaleLowerCase().includes(categorySearch.trim().toLocaleLowerCase()),
  );
  const visibleItems = items
    .filter((item) => !selected || catalogueCategories(item).includes(selected))
    .filter((item) => {
      const normalizedType = item.type.toLocaleLowerCase();
      return (
        itemType === 'all' ||
        (itemType === 'goods' && normalizedType.startsWith('good')) ||
        (itemType === 'services' && normalizedType.startsWith('serv'))
      );
    })
    .filter((item) =>
      `${item.name} ${item.code} ${item.description} ${catalogueCategories(item).join(' ')}`
        .toLocaleLowerCase()
        .includes(itemSearch.trim().toLocaleLowerCase()),
    )
    .sort((a, b) =>
      itemSort === 'name-desc'
        ? b.name.localeCompare(a.name)
        : a.name.localeCompare(b.name),
    );
  if (review) {
    const visible = submissions.filter(
      (item) =>
        (!reviewStatus || item.status === reviewStatus) &&
        `${item.id} ${item.source_name} ${item.submitted_by} ${item.rows.map((row) => `${catalogueCategories(row).join(' ')} ${row.name}`).join(' ')}`
          .toLowerCase()
          .includes(reviewSearch.toLowerCase()),
    );
    const current = visible.find((item) => item.id === reviewId) ?? visible[0];
    const pages = Math.max(1, Math.ceil((current?.rows.length || 0) / 20));
    return (
      <section aria-label="Catalogue Finance approvals" className="grid min-w-0 gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-lg font-semibold">Catalogue and item approvals</h2>
            <p className="mt-1 text-sm text-muted">
              Review catalogue changes.
            </p>
          </div>
          <button
            type="button"
            className="refresh-action-button"
            disabled={busy || loading}
            onClick={() => setRevision((value) => value + 1)}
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
            <div className="min-w-0"><SearchInput value={reviewSearch} onValueChange={setReviewSearch} placeholder="Document, item, category or added by" aria-label="Search catalogue submissions" /></div>
            <label className="mb-4 flex flex-wrap items-center gap-2 text-sm">
              Status
              <Select
                aria-label="Catalogue approval status"
                value={reviewStatus}
                onChange={(event) => setReviewStatus(event.target.value)}>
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
                        placeholder="Required for rejection or return. Explain what should be corrected." className="w-full min-w-0" />
                    </label>
                    <p className="text-xs text-muted">
                      Approval publishes all items and categories together. Return requests
                      corrections; rejection closes the submission.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={busy}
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
                <GroupedRows rows={current.rows.slice((reviewPage - 1) * 20, reviewPage * 20)} />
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
    <section className="grid min-w-0 gap-5" aria-label="Catalogue and categories">
      <PageHeader
        title="Catalogue & categories"
        description="New items need Finance approval."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              disabled={busy}
              onClick={() => void startItem()}
            >
              Add item
            </button>
            {onAddCategory && (
              <button
                type="button"
                disabled={busy}
                className="rounded-lg border border-line bg-panel px-4 py-2 text-sm disabled:opacity-50"
                onClick={onAddCategory}
              >
                Add category
              </button>
            )}
            <label className="inline-flex items-center gap-2 whitespace-nowrap text-sm">
              <input
                type="checkbox"
                checked={updateExisting}
                disabled={busy || rows.length > 0}
                onChange={(event) => setUpdateExisting(event.target.checked)}
              />
              Update matching items
            </label>
            <label className="cursor-pointer rounded-lg border border-line bg-panel px-4 py-2 text-sm">
              Upload catalogue
              <input
                className="sr-only"
                type="file"
                accept=".csv,.xlsx,.docx,.pdf"
                disabled={busy}
                onChange={(event) => {
                  const upload = event.target.files?.[0];
                  if (upload) void preview(upload);
                  event.target.value = '';
                }}
              />
            </label>
            <a
              className="rounded-lg border border-line bg-panel px-4 py-2 text-sm"
              download="catalogue-headers.csv"
              href="data:text/csv;charset=utf-8,Category%2CItem%2CUnit%2CType%2CCategories%2CSchool%20types%2CDescription%2CSchool%2CDepartment%0A"
            >
              Download template
            </a>
            <IconButton
              variant="outline"
              aria-label="Refresh catalogue"
              title="Refresh catalogue"
              icon={<LuRefreshCw />}
              loading={loading || busy}
              onClick={() => setRevision((value) => value + 1)}
            />
          </div>
        }
      />
      {error && (
        <p role="alert" className="rounded-lg border border-rose-400 p-3 text-sm">
          {error}
        </p>
      )}
      {notice && (
        notice === sentNotice ? (
          <div
            role="status"
            className="flex items-center gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-100"
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
              <LuCheck size={15} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block text-xs font-semibold">Sent to Finance</strong>
              <small className="block text-[10px] text-emerald-800 dark:text-emerald-200">
                Awaiting approval.
                {importReport.filter((message) => message.startsWith('Skipped ')).map((message) => (
                  <span className="mt-1 block" key={message}>{message}</span>
                ))}
              </small>
            </span>
            <button
              type="button"
              aria-label="Dismiss success message"
              onClick={() => setNotice('')}
              className="grid size-7 shrink-0 place-items-center rounded-md text-emerald-800 hover:bg-emerald-100 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
            >
              <LuX size={15} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <p role="status" className="rounded-lg border border-emerald-400 p-3 text-sm">
            {notice}
          </p>
        )
      )}
      {loading && <p role="status">Loading catalogue…</p>}
      {!review && (
        <>
          <section className="grid min-w-0 gap-4 rounded-xl border border-line bg-panel p-4 sm:p-5">
            <div
              role="group"
              aria-label="Approved procurement filters"
              className="flex flex-wrap gap-6 border-b border-line"
            >
              {([
                ['categories', 'Approved categories'],
                ['catalogue', 'Approved catalogue'],
              ] as const).map(([view, label]) => (
                <button
                  key={view}
                  type="button"
                  id={`approved-${view}-tab`}
                  aria-pressed={approvedView === view}
                  onClick={() => setApprovedView(view)}
                  className={`-mb-px min-h-11 border-b-2 px-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    approvedView === view
                      ? 'border-accent text-accent'
                      : 'border-transparent text-muted hover:text-content'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          {rows.length > 0 && (
            <section className="grid min-w-0 gap-4 rounded-xl border border-line bg-surface p-4">
              <h3 className="font-semibold">
                {file ? file.name : 'New items'}
              </h3>
              <p className="text-sm text-muted">
                Check items before sending.
              </p>
              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                {[
                  { label: 'Entries', value: rows.length },
                  { label: 'Categories', value: new Set(rows.flatMap(catalogueCategories)).size },
                  {
                    label: 'Shared items',
                    value: rows.filter((row) => row.name && catalogueCategories(row).length > 1)
                      .length,
                  },
                ].map(({ label, value }) => (
                  <div key={label} className="min-w-0 rounded-xl bg-accent/5 px-3 py-3 sm:px-4">
                    <strong className="block text-xl font-semibold text-accent">
                      {value.toLocaleString()}
                    </strong>
                    <span className="text-xs text-muted">{label}</span>
                  </div>
                ))}
              </div>
              <details className="text-sm text-muted">
                <summary className="w-fit cursor-pointer">Item codes</summary>
                <p className="mt-2">
                  Codes are confirmed on approval and released on rejection. Shared items keep one code.
                </p>
              </details>
              {file && importReport.length > 0 && (
                <details className="rounded-lg border border-line bg-accent/5 p-3 text-sm">
                  <summary className="cursor-pointer font-semibold">
                    Upload summary · {rows.length} items
                  </summary>
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {importReport.map((message, index) => (
                      <li key={index}>{message}</li>
                    ))}
                  </ul>
                </details>
              )}
              <datalist id="catalogue-category-options">
                {categoryNames.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
              <div className="grid min-w-0 gap-4 xl:grid-cols-2">
                {rows.slice((previewPage - 1) * 20, previewPage * 20).map((row, offset) => {
                  const index = (previewPage - 1) * 20 + offset;
                  return (
                    <CataloguePreviewItem
                      key={index}
                      row={row}
                      number={index + 1}
                      onChange={(patch) =>
                        setRows((current) =>
                          current.map((entry, position) =>
                            position === index ? { ...entry, ...patch } : entry,
                          ),
                        )
                      }
                      onRemove={() =>
                        setRows((current) => current.filter((_, position) => position !== index))
                      }
                    />
                  );
                })}
              </div>
              {previewPages > 1 && (
                <nav
                  className="flex flex-wrap items-center gap-3"
                  aria-label="Upload preview pages"
                >
                  <button
                    type="button"
                    disabled={previewPage === 1}
                    onClick={() => setPreviewPage((page) => page - 1)}
                  >
                    Previous items
                  </button>
                  <span>
                    Page {previewPage} of {previewPages} - {rows.length} rows
                  </span>
                  <button
                    type="button"
                    disabled={previewPage === previewPages}
                    onClick={() => setPreviewPage((page) => page + 1)}
                  >
                    Next items
                  </button>
                </nav>
              )}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className="rounded-lg border border-line px-3 py-2"
                  onClick={() => {
                    setPreviewPage(Math.floor(rows.length / 20) + 1);
                    setRows((current) => [...current, emptyRow()]);
                  }}
                >
                  Add row
                </button>
                <button
                  type="button"
                  className="rounded-lg bg-accent px-4 py-2 text-white"
                  disabled={busy || rows.some((row) => !row.category.trim())}
                  onClick={() => void send()}
                >
                  {busy ? 'Sending…' : 'Send to Finance'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRows([]);
                    setRevisionOf(undefined);
                    setFile(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </section>
          )}
          {approvedView === 'categories' ? (
            <section
              id="approved-categories-panel"
              aria-labelledby="approved-categories-tab"
              aria-label="Approved categories"
              className="min-w-0"
            >
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <h2 className="m-0 text-base font-semibold">Approved categories</h2>
                <span className="text-xs text-muted">{categoryNames.length}</span>
              </div>
              <div className="max-w-2xl">
                <SearchInput
                  value={categorySearch}
                  onValueChange={setCategorySearch}
                  placeholder="Find a category"
                  aria-label="Find a catalogue category"
                />
              </div>
              <div className="mt-4 grid max-h-[65vh] content-start gap-2 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
                <button
                  type="button"
                  aria-pressed={!selected}
                  onClick={() => setSelected('')}
                  className={`flex min-h-12 items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-sm ${!selected ? 'border-accent-soft-border bg-accent-soft text-accent-ink' : 'border-line text-content hover:bg-surface'}`}
                >
                  <span className="min-w-0 break-words">All categories</span>
                  <span className="shrink-0 text-xs text-muted">{items.length}</span>
                </button>
                {visibleCategoryNames.map((category) => {
                  const count = items.filter((item) => catalogueCategories(item).includes(category)).length;
                  const isSelected = selected === category;
                  return (
                    <div
                      key={category}
                      className={`min-w-0 rounded-lg border p-3 ${isSelected ? 'border-accent-soft-border bg-accent-soft' : 'border-line hover:bg-surface'}`}
                    >
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelected(category)}
                        className="flex min-h-8 w-full items-start justify-between gap-2 text-left text-sm font-medium text-content"
                      >
                        <span className="min-w-0 break-words">{category}</span>
                        <span className="shrink-0 pt-0.5 text-xs text-muted">{count}</span>
                      </button>
                      {(onEditCategory || (canDeleteCategory && categories.some((entry) => entry.name === category))) && (
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                          {onEditCategory && (
                            <button
                              className="text-left text-xs font-medium text-accent"
                              type="button"
                              onClick={() => onEditCategory(category)}
                            >
                              Edit category
                            </button>
                          )}
                          {canDeleteCategory && categories.some((entry) => entry.name === category) && (
                            <button
                              type="button"
                              disabled={busy || loading}
                              className="inline-flex items-center gap-1 text-xs font-medium text-danger-text disabled:opacity-50"
                              onClick={() => void deleteCategory(category)}
                              aria-label={`Delete category ${category}`}
                            >
                              <LuTrash2 aria-hidden="true" /> Delete
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {!visibleCategoryNames.length && (
                  <p className="m-0 px-2 py-4 text-center text-sm text-muted">
                    No categories match your search.
                  </p>
                )}
              </div>
            </section>

          ) : (
            <section
              id="approved-catalogue-panel"
              aria-labelledby="approved-catalogue-tab"
              aria-label="Approved catalogue"
              className="min-w-0"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="mb-1 text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">
                    Approved catalogue
                  </p>
                  <h2 className="m-0 break-words text-lg font-semibold">
                    {selected || 'All categories'}
                  </h2>
                  <p className="mb-0 mt-1 text-sm text-muted">
                    {visibleItems.length.toLocaleString()} {visibleItems.length === 1 ? 'item' : 'items'}
                  </p>
                </div>
              </div>
              <div className="mt-4 grid min-w-0 gap-3 md:grid-cols-[minmax(0,1fr)_170px_150px]">
                <div className="min-w-0">
                  <SearchInput
                    value={itemSearch}
                    onValueChange={setItemSearch}
                    placeholder="Find an item, code or description"
                    aria-label="Find a catalogue item"
                  />
                </div>
                <Select
                  value={itemType}
                  onChange={(event) => setItemType(event.target.value)}
                  aria-label="Filter catalogue by type"
                >
                  <option value="all">Goods &amp; services</option>
                  <option value="goods">Goods</option>
                  <option value="services">Services</option>
                </Select>
                <Select
                  value={itemSort}
                  onChange={(event) => setItemSort(event.target.value)}
                  aria-label="Sort catalogue items"
                >
                  <option value="name-asc">Name A–Z</option>
                  <option value="name-desc">Name Z–A</option>
                </Select>
              </div>

              {loading ? (
                <p role="status" className="py-10 text-center text-sm text-muted">
                  Loading approved catalogue…
                </p>
              ) : visibleItems.length ? (
                <div className="mt-4 grid min-w-0 grid-cols-1 items-stretch gap-4 md:grid-cols-2 2xl:grid-cols-3">
                  {visibleItems.map((item) => {
                    const isService = item.type.toLocaleLowerCase().startsWith('serv');
                    const ItemIcon = isService ? LuWrench : LuPackage;
                    const itemCategories = catalogueCategories(item);
                    return (
                      <article
                        key={item.id}
                        className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-panel p-4 transition-colors hover:border-accent-soft-border"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                            <ItemIcon size={20} aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="m-0 text-xs text-muted">
                              {item.code || `Item ${item.id}`} · {isService ? 'Service' : 'Goods'}
                            </p>
                            <h3 className="mb-0 mt-1 break-words text-sm font-semibold">
                              {item.name}
                            </h3>
                          </div>
                        </div>
                        <div className="flex min-w-0 flex-wrap gap-2">
                          {itemCategories.slice(0, 2).map((category) => (
                            <button
                              key={category}
                              type="button"
                              onClick={() => setSelected(category)}
                              className="max-w-full break-words rounded-md border border-line px-2 py-1 text-left text-xs text-muted hover:bg-surface"
                              title={`Show ${category}`}
                            >
                              {category}
                            </button>
                          ))}
                          {itemCategories.length > 2 && (
                            <span className="rounded-md border border-line px-2 py-1 text-xs text-muted">
                              +{itemCategories.length - 2} more
                            </span>
                          )}
                        </div>
                        <div className="mt-auto flex min-w-0 items-center justify-between gap-3 border-t border-line pt-3 text-xs text-muted">
                          <span className="min-w-0 break-words">
                            Unit: {item.unit || 'Not specified'}
                            {item.school_types?.length ? ` · ${item.school_types.join(', ')}` : ''}
                          </span>
                          <button
                            type="button"
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 font-medium text-accent hover:bg-surface"
                            onClick={() => {
                              setRows([{ ...item, item_id: item.id }]);
                              setFile(null);
                            }}
                          >
                            <LuPencil size={14} aria-hidden="true" /> Edit item
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-4 rounded-lg border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
                  {items.length
                    ? 'No items match these filters.'
                    : 'No approved items yet.'}
                </p>
              )}
            </section>
          )}
          </section>
        </>
      )}
      <section className="grid gap-3">
        <h3 className="font-semibold">
          {review ? 'Submissions for Finance review' : 'Submission history'}
        </h3>
        {!submissions.length && !loading && (
          <p className="text-sm text-muted">No catalogue submissions.</p>
        )}
        {submissions.map((submission) => (
          <details key={submission.id} className="min-w-0 rounded-lg border border-line p-4">
            <summary className="cursor-pointer break-words font-semibold">
              #{submission.id} · {submission.source_name} · {submission.status}
              <small className="mt-1 block font-normal text-muted">
                Added by {submission.submitted_by} · {submission.rows.length} rows
              </small>
            </summary>
            {submission.status === 'Returned' && (
              <button
                type="button"
                disabled={busy}
                className="mt-3 rounded-lg bg-accent px-3 py-2 text-sm text-white"
                onClick={async () => {
                  setBusy(true);
                  setError('');
                  try {
                    const response = await request<{ rows: Row[] }>(endpoint, {
                      method: 'POST',
                      body: JSON.stringify({
                        action: 'preview',
                        rows: submission.rows.map((row) => ({
                          ...row,
                          code: row.item_id ? row.code : '',
                        })),
                      }),
                    });
                    setRows(response.rows);
                    setFile(null);
                    setImportReport([]);
                    setPreviewPage(1);
                    setRevisionOf(submission.id);
                    setNotice(
                      `Correct submission #${submission.id}, then send it back to Finance. Original document will be retained.`,
                    );
                  } catch (reason) {
                    setError(errorText(reason));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Correct and resend
              </button>
            )}
            <div className="mt-4 grid gap-3">
              <GroupedRows rows={submission.rows} />
              {submission.has_file && (
                <button
                  type="button"
                  className="justify-self-start rounded border border-line px-3 py-2"
                  onClick={() => void download(submission)}
                >
                  Download submitted document
                </button>
              )}
              {submission.reviewed_by && (
                <p className="text-sm">Reviewed by {submission.reviewed_by}</p>
              )}
              {submission.review_note && (
                <p className="text-sm">Review note: {submission.review_note}</p>
              )}
              {review && submission.can_review && (
                <>
                  <label className="grid gap-1 text-sm">
                    Review note (required when rejecting)
                    <Textarea

                      value={notes[submission.id] || ''}
                      onChange={(event) =>
                        setNotes((current) => ({ ...current, [submission.id]: event.target.value }))
                      } className="w-full" />
                  </label>
                  <div className="flex flex-wrap gap-3">
                    <button
                      className="rounded bg-accent px-4 py-2 text-white"
                      disabled={busy}
                      type="button"
                      onClick={() => void decide(submission.id, 'approve')}
                    >
                      Approve and publish
                    </button>
                    <button
                      className="rounded border border-line px-4 py-2"
                      disabled={busy || !notes[submission.id]?.trim()}
                      type="button"
                      onClick={() => void decide(submission.id, 'reject')}
                    >
                      Reject
                    </button>
                  </div>
                </>
              )}
            </div>
          </details>
        ))}
      </section>
    </section>
  );
}
