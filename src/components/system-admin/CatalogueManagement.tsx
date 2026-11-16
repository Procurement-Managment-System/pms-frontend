import { useCallback, useEffect, useState } from 'react';
import { catalogueCategories } from '../../utils/catalogueCategories.ts';
import { request } from '../../api/client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import { adminConfigurationApi } from '../../api/settings/systemSettings.ts';
import { notifyNotificationsChanged } from '../../api/activity/notifications.ts';
import { LuCheck, LuDownload, LuFileText, LuRefreshCw, LuSearch, LuX } from 'react-icons/lu';
import { FinanceAlert } from '../finance/FinanceAlert.tsx';
import { FinanceStatusBadge } from '../finance/FinanceStatusBadge.tsx';

type Row = {
  categories?: string[];
  additionalCategories?: string;
  item_id?: number;
  is_active?: boolean;
  category: string;
  name: string;
  type: string;
  description: string;
  code: string;
  baseline?: {
    name: string;
    category: string;
    type: string;
    code: string;
    description: string;
    is_active: boolean;
  };
};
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
  created_at?: string;
  reviewed_at?: string | null;
};
type Item = Row & { id: number };
const emptyRow = (): Row => ({ category: '', name: '', type: 'goods', description: '', code: '' });
const endpoint = '/api/catalogue/submissions/';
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
                      {row.description && (
                        <small className="block text-muted">{row.description}</small>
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
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<{ name: string; type: string }[]>([]);
  const [selected, setSelected] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [previewPage, setPreviewPage] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [importReport, setImportReport] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [revision, setRevision] = useState(0);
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
          listRecords<{ name: string; type: string; status: string }>('/api/frontend/categories/'),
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

  const previewPages = Math.max(1, Math.ceil(rows.length / 20));
  useEffect(() => {
    if (previewPage > previewPages) setPreviewPage(previewPages);
  }, [previewPage, previewPages]);

  async function preview(upload: File) {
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
      const response = await request<{ rows: Row[]; import_report?: string[] }>(endpoint, {
        method: 'POST',
        body,
      });
      setRows(response.rows);
      setImportReport(response.import_report ?? []);
      setFile(upload);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  async function startItem() {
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
      if (file) body.set('file', file);
      await request<Submission>(endpoint, { method: 'POST', body });
      setRows([]);
      setFile(null);
      setNotice('Sent to Finance. Items become available after approval.');
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  async function decide(id: number, decision: 'approve' | 'reject') {
    setBusy(true);
    setError('');
    try {
      await request(`${endpoint}${id}/review/`, {
        method: 'POST',
        body: JSON.stringify({ decision, note: notes[id] || '' }),
      });
      setNotice(
        decision === 'approve'
          ? 'Approved. Categories and items are now available for requests.'
          : 'Rejected. Nothing from this submission was published.',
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
  if (review) {
    const visible = submissions.filter(
      (item) =>
        (!reviewStatus || item.status === reviewStatus) &&
        `${item.id} ${item.source_name} ${item.submitted_by} ${item.rows.map((row) => `${catalogueCategories(row).join(' ')} ${row.name}`).join(' ')}`
          .toLowerCase()
          .includes(reviewSearch.toLowerCase()),
    );
    const current = submissions.find((item) => item.id === reviewId);
    const pages = Math.max(1, Math.ceil((current?.rows.length || 0) / 20));
    return (
      <section aria-label="Catalogue Finance approvals" className="grid min-w-0 gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-lg font-semibold">Catalogue and item approvals</h2>
            <p className="mt-1 text-sm text-muted">
              Review uploads, new items and edits before publishing them for every user.
            </p>
          </div>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm disabled:opacity-50"
            disabled={busy || loading}
            onClick={() => setRevision((value) => value + 1)}
          >
            <LuRefreshCw aria-hidden="true" />
            Refresh
          </button>
        </header>
        <div className="grid gap-3 sm:grid-cols-3">
          {['Pending', 'Approved', 'Rejected'].map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={reviewStatus === value}
              aria-label={financeVariant ? `Show ${value === 'Pending' ? 'awaiting Finance' : value.toLowerCase()} catalogue submissions` : undefined}
              onClick={() => setReviewStatus(value)}
              className={`rounded-xl border bg-panel p-4 text-left ${financeVariant ? 'finance-catalogue-kpi cursor-pointer transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent' : ''} ${reviewStatus === value ? 'border-accent' : 'border-line'}`}
            >
              <span className="block text-sm text-muted">
                {value === 'Pending' ? 'Awaiting Finance' : value}
              </span>
              <strong className="mt-2 block text-2xl">
                {loading ? '—' : submissions.filter((item) => item.status === value).length}
              </strong>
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
        <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <section
            aria-label="Catalogue submissions"
            className="min-w-0 rounded-xl border border-line bg-panel p-4"
          >
            <label className="mb-3 flex items-center gap-2 rounded-lg border border-line bg-surface px-3">
              <LuSearch aria-hidden="true" />
              <input
                aria-label="Search catalogue submissions"
                value={reviewSearch}
                onChange={(event) => setReviewSearch(event.target.value)}
                placeholder="Document, item, category or added by"
                className="min-h-10 min-w-0 w-full bg-transparent text-sm"
              />
            </label>
            <label className="mb-4 flex flex-wrap items-center gap-2 text-sm">
              Status
              <select
                aria-label="Catalogue approval status"
                value={reviewStatus}
                onChange={(event) => setReviewStatus(event.target.value)}
                className="min-h-10 rounded-lg border border-line bg-surface px-3"
              >
                <option value="">All submissions</option>
                <option>Pending</option>
                <option>Approved</option>
                <option>Rejected</option>
              </select>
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
                  aria-pressed={reviewId === item.id}
                  onClick={() => {
                    setReviewId(item.id);
                    setReviewPage(1);
                  }}
                  className={`min-w-0 rounded-lg border p-4 text-left ${reviewId === item.id ? 'border-accent bg-surface' : 'border-line bg-panel'}`}
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <strong className="break-all text-sm">
                      {item.source_name || 'Manual entry'}
                    </strong>
                    {financeVariant ? <FinanceStatusBadge status={item.status}/> : <span className="text-xs text-muted">{item.status}</span>}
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
                      Previous rows
                    </button>
                    <span>
                      Page {reviewPage} of {pages} · {current.rows.length} rows
                    </span>
                    <button
                      type="button"
                      disabled={reviewPage === pages}
                      onClick={() => setReviewPage((value) => value + 1)}
                    >
                      Next rows
                    </button>
                  </nav>
                )}
                {current.review_note && (
                  <p className="mt-4 whitespace-pre-wrap rounded-lg border border-line bg-surface p-3 text-sm">
                    Decision note: {current.review_note}
                  </p>
                )}
                {current.can_review ? (
                  <div className="mt-5 border-t border-line pt-5">
                    <label className="grid gap-2 text-sm">
                      Review note
                      <textarea
                        maxLength={5000}
                        rows={4}
                        disabled={busy}
                        value={notes[current.id] || ''}
                        onChange={(event) =>
                          setNotes((value) => ({ ...value, [current.id]: event.target.value }))
                        }
                        placeholder="Required when rejecting. Explain what should be corrected."
                        className="w-full min-w-0 rounded-lg border border-line bg-surface p-3"
                      />
                    </label>
                    <p className="text-xs text-muted">
                      Approval publishes the complete submission together. Rejection keeps it out of
                      the shared catalogue.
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
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-muted">
                    {current.status === 'Pending'
                      ? 'An independent Finance reviewer must decide this submission.'
                      : 'This decision has been recorded.'}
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
    <section
      className="grid min-w-0 gap-5 rounded-xl border border-line bg-panel p-5"
      aria-label={review ? 'Catalogue Finance approvals' : 'Catalogue and categories'}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            {review ? 'Catalogue approvals' : 'Catalogue & categories'}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {review
              ? 'Review the complete submission before publishing it for every user.'
              : 'Organise items by category. New entries and uploads go to Finance before publication.'}
          </p>
        </div>
        <button
          type="button"
          className="rounded-lg border border-line px-3 py-2"
          disabled={loading || busy}
          onClick={() => setRevision((value) => value + 1)}
        >
          Refresh
        </button>
      </header>
      {error && (
        <p role="alert" className="rounded-lg border border-rose-400 p-3 text-sm">
          {error}
        </p>
      )}
      {notice && (
        notice === 'Sent to Finance. Items become available after approval.' ? (
          <div
            role="status"
            className="flex items-center gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-100"
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
              <LuCheck size={15} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block text-xs font-semibold">Sent to Finance successfully</strong>
              <small className="block text-[10px] text-emerald-800 dark:text-emerald-200">
                Items have been sent to Finance and will be available after approval.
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
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="rounded-lg bg-accent px-4 py-2 text-white"
              disabled={busy}
              onClick={() => void startItem()}
            >
              Add item
            </button>
            {onAddCategory && (
              <button
                type="button"
                disabled={busy}
                className="rounded-lg border border-line px-4 py-2"
                onClick={onAddCategory}
              >
                Add category
              </button>
            )}
            <label className="cursor-pointer rounded-lg border border-line px-4 py-2">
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
              className="rounded-lg border border-line px-4 py-2"
              download="catalogue-headers.csv"
              href="data:text/csv;charset=utf-8,Category%2CItem%2CType%2CDescription%2CCode%0A"
            >
              Download column headings
            </a>
          </div>
          <p className="text-sm text-muted">
            Excel/CSV, Word tables or selectable-text PDF tables · 10 MB maximum · 2,000 rows.
            Columns: Category, Item, Type (goods/services), Description and optional Code. Leave
            Item blank to add only a category. Excel also supports multiple sheets with section
            headings and items in column B. Scanned PDFs are not supported.
          </p>
          {rows.length > 0 && (
            <section className="grid gap-3 rounded-xl border border-accent p-4">
              <h3 className="font-semibold">
                {file ? `Review upload: ${file.name}` : 'New catalogue entries'}
              </h3>
              <p className="text-sm text-muted">
                Check category assignments before sending. Codes omitted here are generated when you
                send.
              </p>
              {file && importReport.length > 0 && (
                <details className="rounded-lg border border-line p-3 text-sm" open>
                  <summary className="cursor-pointer font-semibold">
                    Import summary · {rows.length} entries to review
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
              {rows.slice((previewPage - 1) * 20, previewPage * 20).map((row, offset) => {
                const index = (previewPage - 1) * 20 + offset;
                return (
                  <fieldset
                    key={index}
                    className="grid min-w-0 gap-3 rounded-lg border border-line p-3 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    <legend className="px-1 text-sm">
                      {row.item_id ? 'Edit item' : 'Row'} {index + 1}
                    </legend>
                    {(['category', 'name', 'description', 'code'] as const).map((key) => (
                      <label className="grid min-w-0 gap-1 text-sm" key={key}>
                        {
                          {
                            category: 'Category',
                            name: 'Item name (blank for category only)',
                            description: 'Description',
                            code: 'Item code (optional)',
                          }[key]
                        }
                        <input
                          className="w-full rounded border border-line bg-surface px-3 py-2"
                          list={key === 'category' ? 'catalogue-category-options' : undefined}
                          value={row[key]}
                          maxLength={key === 'name' ? 200 : key === 'description' ? 10000 : 100}
                          onChange={(event) =>
                            setRows((current) =>
                              current.map((entry, position) =>
                                position === index
                                  ? {
                                      ...entry,
                                      [key]: event.target.value,
                                      ...(key === 'category'
                                        ? {
                                            categories: [
                                              event.target.value,
                                              ...catalogueCategories(entry).filter(
                                                (name) => name !== entry.category,
                                              ),
                                            ],
                                          }
                                        : {}),
                                    }
                                  : entry,
                              ),
                            )
                          }
                        />
                      </label>
                    ))}
                    <label className="grid min-w-0 gap-1 text-sm">
                      Additional categories (one per line)
                      <textarea
                        className="w-full rounded border border-line bg-surface px-3 py-2"
                        rows={3}
                        value={
                          row.additionalCategories ??
                          catalogueCategories(row)
                            .filter((name) => name !== row.category)
                            .join('\n')
                        }
                        onChange={(event) => {
                          const additionalCategories = event.target.value;
                          const additional = event.target.value
                            .split('\n')
                            .map((name) => name.trim())
                            .filter(Boolean);
                          setRows((current) =>
                            current.map((entry, position) =>
                              position === index
                                ? {
                                    ...entry,
                                    additionalCategories,
                                    categories: [entry.category, ...additional],
                                  }
                                : entry,
                            ),
                          );
                        }}
                      />
                    </label>
                    <label className="grid gap-1 text-sm">
                      Type
                      <select
                        className="rounded border border-line bg-surface px-3 py-2"
                        value={row.type}
                        onChange={(event) =>
                          setRows((current) =>
                            current.map((entry, position) =>
                              position === index ? { ...entry, type: event.target.value } : entry,
                            ),
                          )
                        }
                      >
                        <option value="goods">Goods</option>
                        <option value="services">Services</option>
                      </select>
                    </label>
                    {row.item_id && (
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={row.is_active === false}
                          onChange={(event) =>
                            setRows((current) =>
                              current.map((entry, position) =>
                                position === index
                                  ? { ...entry, is_active: !event.target.checked }
                                  : entry,
                              ),
                            )
                          }
                        />
                        Make this item inactive after approval
                      </label>
                    )}
                    <button
                      type="button"
                      className="self-end rounded-lg border border-line px-3 py-2"
                      onClick={() =>
                        setRows((current) => current.filter((_, position) => position !== index))
                      }
                    >
                      Remove row
                    </button>
                  </fieldset>
                );
              })}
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
                    Previous rows
                  </button>
                  <span>
                    Page {previewPage} of {previewPages} - {rows.length} rows
                  </span>
                  <button
                    type="button"
                    disabled={previewPage === previewPages}
                    onClick={() => setPreviewPage((page) => page + 1)}
                  >
                    Next rows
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
                  {busy ? 'Sending…' : 'Send to Finance for approval'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRows([]);
                    setFile(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </section>
          )}
          <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(180px,1fr)_3fr]">
            <nav aria-label="Catalogue categories" className="grid content-start gap-2">
              <h3 className="font-semibold">Approved categories</h3>
              <button
                type="button"
                className="rounded border border-line p-2 text-left"
                aria-pressed={!selected}
                onClick={() => setSelected('')}
              >
                All categories ({items.length} items)
              </button>
              {categoryNames.map((category) => (
                <div key={category} className="grid gap-1">
                  <button
                    type="button"
                    key={category}
                    aria-pressed={selected === category}
                    className={`break-words rounded border p-2 text-left ${selected === category ? 'border-accent bg-surface' : 'border-line'}`}
                    onClick={() => setSelected(category)}
                  >
                    {category}{' '}
                    <small>
                      ({items.filter((item) => catalogueCategories(item).includes(category)).length}
                      )
                    </small>
                  </button>
                  {onEditCategory && (
                    <button
                      className="text-left text-sm text-accent"
                      type="button"
                      onClick={() => onEditCategory(category)}
                    >
                      Edit category
                    </button>
                  )}
                </div>
              ))}
            </nav>
            <div className="min-w-0">
              <GroupedRows
                selectedCategory={selected}
                rows={items.filter(
                  (item) => !selected || catalogueCategories(item).includes(selected),
                )}
                onEdit={(item) => {
                  setRows([{ ...item, item_id: item.id }]);
                  setFile(null);
                }}
              />
              {!items.length && !loading && <p>No approved items yet.</p>}
            </div>
          </div>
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
                    <textarea
                      className="w-full rounded border border-line bg-surface p-3"
                      value={notes[submission.id] || ''}
                      onChange={(event) =>
                        setNotes((current) => ({ ...current, [submission.id]: event.target.value }))
                      }
                    />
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
