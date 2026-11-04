import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';
import { request, download } from '../../api/client.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LuChevronLeft,
  LuChevronRight,
  LuDownload,
  LuFilter,
  LuSearch,
  LuX,
} from 'react-icons/lu';

type Qualification = 'Qualified' | 'Under review' | 'Documents expired' | 'Not recorded';
type PortalAccess = 'Active' | 'Suspended' | 'Inactive';

interface SupplierDocument {
  id: string;
  url: string;
  name: string;
  label: string;
  status: string;
}

interface Supplier {
  documents?: SupplierDocument[];
  id: string;
  name: string;
  code: string;
  location: string;
  category: string;
  contact: string;
  qualification: Qualification;
  portalAccess: PortalAccess;
  contactPerson: string;
  phone: string;
  registration: string;
  rating?: number | string;
  onTimeDelivery?: number | string;
  taxId: string;
  suspensionReason?: string;
}

const emptySupplier: Supplier = {
  id: '',
  name: '',
  code: '',
  location: '',
  category: '',
  contact: '',
  qualification: 'Under review',
  portalAccess: 'Inactive',
  contactPerson: '',
  phone: '',
  registration: '',
  taxId: '',
};

function SupplierPerformance() {
  return (
    <section className="supplier-performance">
      <h3>Supplier performance</h3>
      <p>No recorded performance data is available.</p>
    </section>
  );
}

export function ProcurementSuppliersSection({ createRequest }: { createRequest: number }) {
  const lastCreateRequest = useRef(createRequest);
  const api = useApiCollection<Supplier>('/api/frontend/suppliers/');
  const suppliers = api.records;
  const [query, setQuery] = useState('');
  const [qualification, setQualification] = useState('All qualifications');
  const [accountStatus, setAccountStatus] = useState('All account statuses');
  const [directoryTab, setDirectoryTab] = useState<'All' | 'Active' | 'Under Review' | 'Suspended'>('All');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(emptySupplier);
  const [managed, setManaged] = useState<Supplier | null>(null);
  const [inviteSent, setInviteSent] = useState('');
  const [suspending, setSuspending] = useState<Supplier | null>(null);
  const [suspensionReason, setSuspensionReason] = useState('');
  const [previewDocument, setPreviewDocument] = useState<SupplierDocument | null>(null);
  const pageSize = 6;

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return suppliers.filter(
      (supplier) =>
        (!term ||
          `${supplier.name} ${supplier.code} ${supplier.contact} ${supplier.registration}`.toLowerCase().includes(term)) &&
        (directoryTab === 'All' || (directoryTab === 'Active' ? supplier.portalAccess === 'Active' : directoryTab === 'Under Review' ? supplier.qualification === 'Under review' : supplier.portalAccess === 'Suspended')) &&
        (qualification === 'All qualifications' || supplier.qualification === qualification) &&
        (accountStatus === 'All account statuses' || supplier.portalAccess === accountStatus),
    );
  }, [suppliers, query, qualification, accountStatus, directoryTab]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  const directoryCounts = {
    All: suppliers.length,
    Active: suppliers.filter((supplier) => supplier.portalAccess === 'Active').length,
    'Under Review': suppliers.filter((supplier) => supplier.qualification === 'Under review').length,
    Suspended: suppliers.filter((supplier) => supplier.portalAccess === 'Suspended').length,
  };

  useEffect(() => {
    if (createRequest !== lastCreateRequest.current) {
      lastCreateRequest.current = createRequest;
      setDraft({ ...emptySupplier, id: crypto.randomUUID() });
      setEditing(true);
    }
  }, [createRequest]);

  async function registerSupplier(event: React.FormEvent) {
    event.preventDefault();
    // Invitations require the supplier onboarding service, which is not connected yet.
    return;
  }

  async function updateManaged(changes: Partial<Supplier>) {
    if (!managed) return false;
    const saved = await api.save({ ...managed, ...changes });
    if (!saved) return false;
    setManaged(saved);
    return true;
  }

  async function suspendSupplier(event: React.FormEvent) {
    event.preventDefault();
    const reason = suspensionReason.trim();
    if (!suspending || !reason) return;
    if (!(await updateManaged({ portalAccess: 'Suspended', suspensionReason: reason }))) return;
    setSuspending(null);
    setSuspensionReason('');
  }

  async function downloadDocument(document: SupplierDocument) {
    try {
      await download(document.url, document.name);
    } catch (reason) {
      api.setError(reason instanceof Error ? reason.message : 'Unable to download document.');
    }
  }

  return (
    <section className="supplier-section">
      <ApiFeedback {...api} />
      <p className="mb-3 text-[10px] font-medium text-muted">Home / Suppliers / Supplier Directory</p>
      {inviteSent && (
        <div className="supplier-invite-success" role="status">
          <span>{inviteSent}</span>
          <button onClick={() => setInviteSent('')}>
            <LuX size={15} />
          </button>
        </div>
      )}
      <section className="card supplier-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <label className="flex h-9 min-w-[190px] flex-1 items-center gap-2 rounded-lg border border-line bg-panel px-2.5 text-muted">
            <LuSearch size={15} />
            <input className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none placeholder:text-muted" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search by reference, description…" aria-label="Search suppliers" />
          </label>
          <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content transition-colors hover:border-accent hover:bg-accent hover:text-white"><LuFilter size={14}/>Filters</button>
          {filtersOpen && <>
            <select className="h-9 rounded-lg border border-line bg-panel px-2 text-xs text-content" value={qualification} onChange={(event) => { setQualification(event.target.value); setPage(1); }} aria-label="Filter qualifications"><option>All qualifications</option><option>Qualified</option><option>Under review</option><option>Documents expired</option></select>
            <select className="h-9 rounded-lg border border-line bg-panel px-2 text-xs text-content" value={accountStatus} onChange={(event) => { setAccountStatus(event.target.value); setPage(1); }} aria-label="Filter account status"><option>All account statuses</option><option>Active</option><option>Inactive</option><option>Suspended</option></select>
          </>}
        </div>
        <div className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-2" role="tablist" aria-label="Supplier status">
          {(['All', 'Active', 'Under Review', 'Suspended'] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={directoryTab === tab} onClick={() => { setDirectoryTab(tab); setPage(1); }} className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold transition-colors ${directoryTab === tab ? 'border-amber-400 text-amber-500' : 'border-transparent text-muted hover:border-accent/50 hover:text-accent'}`}>{tab} <span className="ml-1 text-[10px]">({directoryCounts[tab]})</span></button>)}
        </div>
        <div className="overflow-x-auto">
          <table className="supplier-table min-w-[850px]">
            <thead className="bg-surface text-[9px] uppercase tracking-wide text-muted">
              <tr>{['Supplier', 'Category', 'Registration', 'Rating', 'On-time', 'Status', 'Action'].map((heading) => <th key={heading}>{heading}</th>)}</tr>
            </thead>
            <tbody>
              {pageItems.map((supplier) => (
                <tr key={supplier.id}>
                  <td>
                    <strong>{supplier.name}</strong>
                    <small>{supplier.code} · {supplier.location}</small>
                  </td>
                  <td>{supplier.category}</td>
                  <td>{supplier.registration || supplier.code || '—'}</td>
                  <td>{supplier.rating ?? '—'}</td>
                  <td>{supplier.onTimeDelivery == null ? '—' : `${supplier.onTimeDelivery}%`}</td>
                  <td><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${supplier.portalAccess === 'Suspended' ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300' : supplier.qualification === 'Under review' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300' : supplier.portalAccess === 'Active' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-surface text-muted'}`}>{supplier.portalAccess === 'Suspended' ? 'Suspended' : supplier.qualification === 'Under review' ? 'Under Review' : supplier.portalAccess}</span></td>
                  <td>
                    <button className="rounded-md bg-amber-400 px-3 py-1.5 text-[10px] font-semibold text-slate-950 transition-colors hover:bg-accent hover:text-white" onClick={() => setManaged(supplier)}>
                      Profile
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="category-pagination">
            <span>Showing {filtered.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} suppliers</span>
          <div>
            <span>Rows: 6</span>
            <button disabled={page === 1} onClick={() => setPage((value) => value - 1)}>
              <LuChevronLeft />
            </button>
            {Array.from({ length: pageCount }, (_, index) => (
              <button
                className={page === index + 1 ? 'current' : ''}
                key={index}
                onClick={() => setPage(index + 1)}
              >
                {index + 1}
              </button>
            ))}
            <button disabled={page === pageCount} onClick={() => setPage((value) => value + 1)}>
              <LuChevronRight />
            </button>
          </div>
        </div>
      </section>
      {editing && (
        <div className="dialog-backdrop" onMouseDown={() => setEditing(false)}>
          <section
            className="supplier-invite-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="supplier-dialog-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="card-heading">
              <div>
                <h2 id="supplier-dialog-title">Register supplier</h2>
                <p>
                  Supplier invitations are not available yet. Existing supplier records can still be
                  viewed.
                </p>
              </div>
              <button className="icon-button" aria-label="Close" onClick={() => setEditing(false)}>
                <LuX size={19} />
              </button>
            </div>
            <form onSubmit={registerSupplier}>
              <ApiFeedback {...api} />
              <label>
                Supplier email
                <input
                  type="email"
                  required
                  autoFocus
                  value={draft.contact}
                  onChange={(event) => setDraft({ ...draft, contact: event.target.value })}
                  placeholder="supplier@example.com"
                />
              </label>
              <p>Email invitations will be available when supplier onboarding is connected.</p>
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </button>
                <button className="primary-button" disabled>
                  Generate onboarding OTP
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {managed && (
        <div className="drawer-backdrop" onMouseDown={() => setManaged(null)}>
          <aside
            className="supplier-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="managed-supplier-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="supplier-drawer-title">
              <h2>Manage supplier</h2>
              <button className="icon-button" aria-label="Close" onClick={() => setManaged(null)}>
                <LuX size={19} />
              </button>
            </div>
            <div className="supplier-identity">
              <h3 id="managed-supplier-title">{managed.name}</h3>
              <p>
                {managed.code} · {managed.category} · {managed.location}
              </p>
            </div>
            <dl className="supplier-details">
              <div>
                <dt>Contact person</dt>
                <dd>{managed.contactPerson || 'Not provided'}</dd>
              </div>
              <div>
                <dt>Contact email</dt>
                <dd>{managed.contact}</dd>
              </div>
              <div>
                <dt>Phone number</dt>
                <dd>{managed.phone || 'Not provided'}</dd>
              </div>
              <div>
                <dt>Business registration</dt>
                <dd>{managed.registration || 'Not provided'}</dd>
              </div>
              <div>
                <dt>Tax identification number</dt>
                <dd>{managed.taxId || 'Not provided'}</dd>
              </div>
            </dl>
            <section className="supplier-documents">
              <h3>Qualification documents</h3>
              <ApiFeedback {...api} />
              {(managed.documents ?? []).map((document) => (
                <div key={document.id}>
                  <span>{document.name}</span>
                  <select
                    aria-label={`Status of ${document.name}`}
                    value={document.status}
                    disabled={api.busy}
                    onChange={async (event) => {
                      const saved = await api.run(() =>
                        request(`/api/frontend/supplier-documents/${document.id}/`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: event.target.value }),
                        }),
                      );
                      if (saved) {
                        const updated = await api.run(() =>
                          request<Supplier>(`/api/frontend/suppliers/${managed.id}/`),
                        );
                        if (updated) setManaged(updated);
                        api.reload();
                      }
                    }}
                  >
                    {['Under review', 'Verified', 'Rejected', 'Expired'].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                  <button className="text-button" onClick={() => setPreviewDocument(document)}>
                    Details
                  </button>
                  <button className="text-button" onClick={() => downloadDocument(document)}>
                    Download
                  </button>
                </div>
              ))}
              {!managed.documents?.length && <p>No qualification documents have been uploaded.</p>}
              <label>
                Upload a PDF or image
                <input
                  type="file"
                  disabled
                  title="Supplier document uploads are not available yet"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const form = new FormData();
                    form.set('supplier', managed.id);
                    form.set('label', file.name);
                    form.set('file', file);
                    try {
                      await request('/api/frontend/supplier-documents/', {
                        method: 'POST',
                        body: form,
                      });
                      const saved = await request<Supplier>(
                        `/api/frontend/suppliers/${managed.id}/`,
                      );
                      setManaged(saved);
                      api.reload();
                    } catch (reason) {
                      api.setError(reason instanceof Error ? reason.message : 'Upload failed.');
                    }
                  }}
                />
              </label>
            </section>
            <dl className="supplier-statuses">
              <div>
                <dt>Qualification</dt>
                <dd className={managed.qualification === 'Qualified' ? 'success' : ''}>
                  <select
                    aria-label="Qualification status"
                    disabled
                    title="Qualification reviews are not available yet"
                    value={managed.qualification}
                    onChange={(event) =>
                      updateManaged({ qualification: event.target.value as Qualification })
                    }
                  >
                    {['Not recorded', 'Qualified', 'Under review', 'Documents expired'].map(
                      (value) => (
                        <option key={value}>{value}</option>
                      ),
                    )}
                  </select>
                </dd>
              </div>
              <div>
                <dt>Supplier portal</dt>
                <dd>
                  {managed.portalAccess} · {managed.contact}
                </dd>
              </div>
            </dl>
            <SupplierPerformance />
            <div className="supplier-actions">
              <button
                className="catalogue-edit-button supplier-suspend"
                disabled={api.busy}
                onClick={() =>
                  managed.portalAccess === 'Suspended'
                    ? updateManaged({ portalAccess: 'Active', suspensionReason: '' })
                    : (setSuspending(managed), setSuspensionReason(''))
                }
              >
                {managed.portalAccess === 'Suspended'
                  ? 'Restore portal access'
                  : 'Suspend portal access'}
              </button>
            </div>
            <p className="supplier-history-note">
              Supplier profile details are maintained by the supplier. Purchase orders and supplier
              history are retained.
            </p>
          </aside>
        </div>
      )}
      {previewDocument && managed && (
        <div
          className="dialog-backdrop"
          role="presentation"
          onMouseDown={() => setPreviewDocument(null)}
        >
          <section
            className="document-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="document-preview-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="card-heading">
              <div>
                <h2 id="document-preview-title">{previewDocument.name}</h2>
                <p>
                  {managed.name} · {managed.code}
                </p>
              </div>
              <button
                className="icon-button"
                aria-label="Close preview"
                onClick={() => setPreviewDocument(null)}
              >
                <LuX size={19} />
              </button>
            </div>
            <div className="document-preview-page">
              <small>GREENHILL SCHOOLS · SUPPLIER QUALIFICATION</small>
              <h3>{previewDocument.label}</h3>
              <dl>
                <div>
                  <dt>Supplier</dt>
                  <dd>{managed.name}</dd>
                </div>
                <div>
                  <dt>Business registration</dt>
                  <dd>{managed.registration}</dd>
                </div>
                <div>
                  <dt>Tax identification number</dt>
                  <dd>{managed.taxId}</dd>
                </div>
                <div>
                  <dt>Document status</dt>
                  <dd className="success">{previewDocument.status}</dd>
                </div>
              </dl>
            </div>
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setPreviewDocument(null)}>
                Close
              </button>
              <button
                className="primary-button inline-flex items-center gap-2"
                onClick={() => downloadDocument(previewDocument)}
              >
                <LuDownload size={16} /> Download document
              </button>
            </div>
          </section>
        </div>
      )}
      {suspending && (
        <div
          className="dialog-backdrop"
          role="presentation"
          onMouseDown={() => setSuspending(null)}
        >
          <section
            className="suspension-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="suspension-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="suspension-title">Suspend supplier portal access?</h2>
            <p className="suspension-supplier">
              {suspending.name} · {suspending.code}
            </p>
            <p>The supplier will no longer be able to sign in.</p>
            <p>Existing purchase orders and history will remain.</p>
            <form onSubmit={suspendSupplier}>
              <ApiFeedback {...api} />
              <label>
                Reason *
                <textarea
                  required
                  rows={2}
                  value={suspensionReason}
                  onChange={(event) => setSuspensionReason(event.target.value)}
                  placeholder="Enter a reason for suspension"
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setSuspending(null)}
                >
                  Cancel
                </button>
                <button className="primary-button" type="submit">
                  Suspend access
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
