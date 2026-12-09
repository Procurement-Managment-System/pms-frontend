import { useEffect, useMemo, useRef, useState } from 'react';
import { LuBuilding2, LuCheck, LuChevronRight, LuDownload, LuFileText, LuX } from 'react-icons/lu';
import { suppliersApi, type StaffSupplier, type StaffSupplierDocument } from '../../api/suppliers.ts';
import { DataTable } from '../data/index.ts';
import { Dialog, FilterPills, IconButton, Input, SearchInput } from '../../design-system/ui/index.ts';
import { formatDate } from '../../lib/format/index.ts';
import { supplierAccountStatus, supplierDocumentReviewStatus } from '../../lib/status/index.ts';
import { StatusBadge } from '../status/StatusBadge.tsx';
import { REQUIRED_SUPPLIER_DOCUMENTS, supplierDocumentTypeLabel } from '../supplier/supplierDocumentTypes.ts';
import { SupplierDecisionDialog, SupplierSummaryCard, type SupplierReview } from './SupplierDecisionDialog.tsx';
import { supplierCode } from './supplierCode.ts';
import { SupplierRegistrationWorkspace } from './SupplierRegistrationWorkspace.tsx';

type StatusFilter = 'all' | 'PENDING' | 'ACTIVE' | 'REJECTED';
const statusFilters: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All suppliers' },
  { value: 'PENDING', label: 'Pending review' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'REJECTED', label: 'Rejected' },
];

const openButton = 'inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content hover:bg-surface';
const smallButton = 'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold disabled:opacity-50';
const footerButton = 'inline-flex min-w-30 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold disabled:opacity-50';
const openLabel = (supplier: StaffSupplier) => (supplier.status === 'PENDING' ? 'Review' : 'Manage');

/** Required documents first, in their usual order, then anything else the supplier uploaded. */
function documentOrder(document: StaffSupplierDocument) {
  const index = REQUIRED_SUPPLIER_DOCUMENTS.findIndex((type) => type.value === document.document_type);
  return index === -1 ? REQUIRED_SUPPLIER_DOCUMENTS.length : index;
}

export function ProcurementSuppliersSection({ createRequest }: { createRequest: number }) {
  const lastCreate = useRef(createRequest);
  const saving = useRef(false);
  const [registering, setRegistering] = useState(false);
  const [rows, setRows] = useState<StaffSupplier[]>([]);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [revision, refresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<StaffSupplier | null>(null);
  const supplierId = selected?.id;
  const [documents, setDocuments] = useState<StaffSupplierDocument[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [documentError, setDocumentError] = useState('');
  const [review, setReview] = useState<SupplierReview | null>(null);
  const [account, setAccount] = useState('');
  const [primary, setPrimary] = useState(false);
  const [linking, setLinking] = useState(false);

  useEffect(() => {
    if (createRequest !== lastCreate.current) {
      lastCreate.current = createRequest;
      setRegistering(true);
    }
  }, [createRequest]);

  useEffect(() => {
    const controller = new AbortController();
    void suppliersApi.list(false, controller.signal).then((result) => {
      if (!controller.signal.aborted) setRows(result);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Suppliers could not be loaded.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (supplierId == null) return;
    const controller = new AbortController();
    void suppliersApi.documents(supplierId, controller.signal).then((result) => {
      if (!controller.signal.aborted) setDocuments(result);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setDocumentError(reason instanceof Error ? reason.message : 'Documents could not be loaded.');
    }).finally(() => { if (!controller.signal.aborted) setDocumentsLoading(false); });
    return () => controller.abort();
  }, [supplierId]);

  function open(supplier: StaffSupplier) {
    setAccount('');
    setPrimary(false);
    setNotice('');
    setDocumentError('');
    setDocuments([]);
    setDocumentsLoading(true);
    setSelected(supplier);
  }

  async function decide(reason: string) {
    if (!review || !selected) return;
    if ('document' in review) {
      const updated = await suppliersApi.reviewDocument(selected.id, review.document.id, review.action, reason);
      setDocuments((current) => current.map((document) => document.id === updated.id ? updated : document));
      return;
    }
    const updated = review.action === 'approve'
      ? await suppliersApi.approve(selected.id)
      : await suppliersApi.reject(selected.id, reason);
    setSelected(updated);
    window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/suppliers/' } }));
    setRows((current) => current.map((row) => row.id === updated.id ? updated : row));
  }

  async function linkAccount(event: React.FormEvent) {
    event.preventDefault();
    const id = Number(account);
    if (!selected || saving.current || !Number.isSafeInteger(id) || id < 1) return;
    saving.current = true;
    setLinking(true);
    setNotice('');
    setDocumentError('');
    try {
      await suppliersApi.linkAccount(selected.id, id, primary);
      setAccount('');
      setNotice('Supplier account linked.');
    } catch (reason) {
      setDocumentError(reason instanceof Error ? reason.message : 'The account could not be linked.');
    } finally {
      saving.current = false;
      setLinking(false);
    }
  }

  const counts = useMemo(() => ({
    all: rows.length,
    PENDING: rows.filter((row) => row.status === 'PENDING').length,
    ACTIVE: rows.filter((row) => row.status === 'ACTIVE').length,
    REJECTED: rows.filter((row) => row.status === 'REJECTED').length,
  }), [rows]);
  const query = search.trim().toLowerCase();
  const visible = rows.filter((row) => (filter === 'all' || row.status === filter)
    && [row.name, row.registration_number, row.email].some((value) => value?.toLowerCase().includes(query)))
    .sort((left, right) => {
      const receivedDifference = Date.parse(right.created_at ?? '') - Date.parse(left.created_at ?? '');
      return (Number.isNaN(receivedDifference) ? 0 : receivedDifference) || right.id - left.id;
    });
  const summary = `Showing ${visible.length} of ${rows.length} suppliers`;
  const emptyMessage = rows.length ? 'No suppliers match these filters.' : 'No suppliers yet. Register a supplier to get started.';
  const sortedDocuments = [...documents].sort((a, b) => documentOrder(a) - documentOrder(b));
  const verifiedRequired = REQUIRED_SUPPLIER_DOCUMENTS.filter((type) => documents.some(
    (document) => document.document_type === type.value && document.effective_status === 'VERIFIED',
  )).length;
  const retry = () => { setError(''); setLoading(true); refresh((value) => value + 1); };

  return <section className="grid min-w-0 gap-3" aria-labelledby="supplier-directory-title">
    <header>
      <h2 id="supplier-directory-title" className="mb-0 mt-1 text-lg font-bold text-content">Supplier Directory</h2>
      <p className="mb-0 mt-0.5 text-xs text-muted">Every registered supplier. Open a supplier to check their documents and approve their registration.</p>
    </header>
    <div className="overflow-hidden rounded-card border border-line bg-panel text-content">
      <div className="data-table-toolbar border-b border-line p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterPills label="Filter suppliers by status" value={filter} onValueChange={(value) => setFilter(value as StatusFilter)}
            options={statusFilters.map((option) => ({ ...option, count: counts[option.value] }))} />
          <div className="w-full max-w-sm"><SearchInput value={search} onValueChange={setSearch} aria-label="Search suppliers" placeholder="Search suppliers" /></div>
        </div>
      </div>

      <DataTable
        framed={false}
        className="hidden md:block"
        label="Suppliers"
        minWidthClass="min-w-170"
        rows={visible}
        rowKey={(supplier) => supplier.id}
        loading={loading}
        error={error || null}
        onRetry={retry}
        empty={{ title: emptyMessage }}
        summary={summary}
        columns={[
          { key: 'supplier', header: 'Supplier', cell: (supplier) => <div className="flex items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface text-muted"><LuBuilding2 size={13} aria-hidden="true" /></span>
            <span className="min-w-0"><strong className="block truncate text-content">{supplier.name}</strong><small className="text-muted">{supplierCode(supplier.id)}</small></span>
          </div> },
          { key: 'contact', header: 'Contact', cell: (supplier) => <>
            <span className="block font-semibold text-content">{supplier.contact_person || '—'}</span>
            <span className="mt-0.5 block max-w-44 truncate text-[10px] text-muted" title={supplier.email}>{supplier.email}</span>
          </> },
          { key: 'phone', header: 'Phone', className: 'text-muted', cell: (supplier) => supplier.phone || '—' },
          { key: 'status', header: 'Status', cell: (supplier) => <StatusBadge status={supplierAccountStatus(supplier.status)} /> },
          { key: 'open', header: <span className="sr-only">Actions</span>, align: 'end', cell: (supplier) => (
            <button type="button" className={openButton} aria-label={`${openLabel(supplier)} ${supplier.name}`} onClick={() => open(supplier)}>
              {openLabel(supplier)}<LuChevronRight size={14} aria-hidden="true" />
            </button>
          ) },
        ]}
      />

      {/* Phones: one card per supplier instead of a table that scrolls sideways. */}
      <div className="md:hidden">
        {loading ? <p role="status" className="m-0 px-3 py-6 text-center text-sm text-muted">Loading suppliers…</p>
          : error ? <div className="px-3 py-6 text-center"><p className="m-0 text-sm text-danger-text">{error}</p><button type="button" className={`${openButton} mt-3`} onClick={retry}>Try again</button></div>
          : visible.length ? <ul className="m-0 grid list-none grid-cols-1 gap-2 p-3">{visible.map((supplier) => <li key={supplier.id} className="min-w-0 rounded-xl border border-line bg-panel p-3">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface text-muted"><LuBuilding2 size={16} aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <strong className="block truncate text-sm text-content">{supplier.name}</strong>
                <div className="mt-1 flex flex-wrap items-center gap-2"><small className="text-xs text-muted">{supplierCode(supplier.id)}</small><StatusBadge status={supplierAccountStatus(supplier.status)} /></div>
              </div>
            </div>
            <dl className="mb-0 mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line pt-3 text-xs">
              <div className="min-w-0"><dt className="text-[10px] text-muted">Contact</dt><dd className="m-0 truncate font-semibold">{supplier.contact_person || '—'}</dd></div>
              <div className="min-w-0"><dt className="text-[10px] text-muted">Phone</dt><dd className="m-0 truncate font-semibold">{supplier.phone || '—'}</dd></div>
            </dl>
            <button type="button" className={`${openButton} mt-3 w-full justify-center`} aria-label={`${openLabel(supplier)} ${supplier.name}`} onClick={() => open(supplier)}>
              {openLabel(supplier)}<LuChevronRight size={14} aria-hidden="true" />
            </button>
          </li>)}</ul>
          : <p className="m-0 px-3 py-6 text-center text-sm text-muted">{emptyMessage}</p>}
        <p className="m-0 border-t border-line px-3 py-2 text-[10px] text-muted">{summary}</p>
      </div>
    </div>

    {registering && <Dialog open title="Register supplier" onClose={() => setRegistering(false)}><SupplierRegistrationWorkspace onSaved={() => { setError(''); refresh((value) => value + 1); window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/suppliers/' } })); }} /></Dialog>}

    {selected && <Dialog open size="lg" title={selected.name} onClose={() => { if (!linking && !review) setSelected(null); }}
      footer={selected.status === 'PENDING' ? <>
        <button type="button" className={`${footerButton} border border-danger-border bg-panel text-danger-text hover:bg-danger-bg`} onClick={() => setReview({ action: 'reject' })}>
          <LuX size={16} aria-hidden="true" />Reject supplier
        </button>
        <button type="button" className={`${footerButton} bg-success-strong text-white hover:bg-success-strong-hover`} onClick={() => setReview({ action: 'approve' })}>
          <LuCheck size={16} aria-hidden="true" />Approve supplier
        </button>
      </> : undefined}
    >
      <SupplierSummaryCard supplier={selected} className="mt-0" />
      <div className="mt-5 flex items-center justify-between gap-3">
        <h3 className="m-0 text-base font-bold">Required documents</h3>
        <span className={`text-xs font-semibold ${verifiedRequired === REQUIRED_SUPPLIER_DOCUMENTS.length ? 'text-success-text' : 'text-muted'}`}>
          {verifiedRequired} of {REQUIRED_SUPPLIER_DOCUMENTS.length} verified
        </span>
      </div>
      {documentsLoading ? <p role="status" className="mb-0 mt-3 text-sm text-muted">Loading documents…</p>
        : !documents.length && !documentError && <p className="mb-0 mt-3 text-sm text-muted">No documents uploaded.</p>}
      <ul className="m-0 mt-3 grid list-none gap-2 p-0">{sortedDocuments.map((document) => {
        const label = supplierDocumentTypeLabel(document.document_type);
        const reviewable = document.effective_status === 'PENDING_REVIEW';
        return <li key={document.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-4 py-3">
          <span className="grid size-10 flex-none place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-200"><LuFileText size={18} aria-hidden="true" /></span>
          <div className="min-w-0 flex-[1_1_12rem]">
            <p className="m-0 text-sm font-semibold text-content">{label}</p>
            <p className="mb-0 mt-1 text-xs text-muted"><span className="block truncate" title={document.original_name}>{document.original_name}</span><span className="block">{document.expiry_date ? `Expires ${formatDate(document.expiry_date)}` : 'No expiry date'}</span></p>
          </div>
          <StatusBadge status={supplierDocumentReviewStatus(document.effective_status)} />
          <div className="flex flex-none items-center gap-2">
            <IconButton size="sm" variant="outline" icon={<LuDownload />} aria-label={`Download ${document.original_name}`} onClick={() => {
              setDocumentError('');
              void suppliersApi.downloadDocument(selected.id, document).catch((reason: unknown) => setDocumentError(reason instanceof Error ? reason.message : 'The document could not be downloaded.'));
            }} />
            {reviewable && <>
              <button type="button" className={`${smallButton} bg-success-strong text-white hover:bg-success-strong-hover`} aria-label={`Verify ${label}`} onClick={() => setReview({ action: 'verify', document })}>
                <LuCheck size={14} aria-hidden="true" />Verify
              </button>
              <button type="button" className={`${smallButton} border border-danger-border bg-panel text-danger-text hover:bg-danger-bg`} aria-label={`Reject ${label}`} onClick={() => setReview({ action: 'reject', document })}>
                <LuX size={14} aria-hidden="true" />Reject
              </button>
            </>}
          </div>
        </li>;
      })}</ul>
      <details className="mt-5 rounded-xl border border-line px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold">Link a supplier user account</summary>
        <form className="mt-3 grid gap-2" onSubmit={linkAccount}>
          <label className="grid gap-1 text-sm">Supplier user ID <Input type="number" min={1} step={1} required value={account} onChange={(event) => setAccount(event.target.value)} /></label>
          <label className="text-sm"><input type="checkbox" checked={primary} onChange={(event) => setPrimary(event.target.checked)} /> Primary account</label>
          <button className={`${openButton} justify-self-start`} type="submit" disabled={linking || !account}>{linking ? 'Linking…' : 'Link account'}</button>
        </form>
      </details>
      {notice && <p role="status" className="mb-0 mt-3 text-sm text-success-text">{notice}</p>}
      {documentError && <p role="alert" className="mb-0 mt-3 text-sm text-danger-text">{documentError}</p>}
    </Dialog>}

    {review && selected && <SupplierDecisionDialog
      review={review}
      supplier={selected}
      verifiedRequired={verifiedRequired}
      requiredCount={REQUIRED_SUPPLIER_DOCUMENTS.length}
      onClose={() => setReview(null)}
      onConfirm={decide}
    />}
  </section>;
}
