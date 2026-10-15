import { useApiCollection } from '../hooks/useApiCollection';
import { ApiFeedback } from '../components/ui/ApiFeedback';
import { request, download } from '../api/client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LuArrowRight,
  LuChevronLeft,
  LuChevronRight,
  LuDownload,
  LuSearch,
  LuX,
} from 'react-icons/lu';

type Qualification = 'Qualified' | 'Under review' | 'Documents expired';
type PortalAccess = 'Active' | 'Suspended' | 'Invited';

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
  portalAccess: 'Invited',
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
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(emptySupplier);
  const [managed, setManaged] = useState<Supplier | null>(null);
  const [inviteSent, setInviteSent] = useState('');
  const [suspending, setSuspending] = useState<Supplier | null>(null);
  const [suspensionReason, setSuspensionReason] = useState('');
  const [previewDocument, setPreviewDocument] = useState<SupplierDocument | null>(null);
  const pageSize = 5;

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return suppliers.filter(
      (supplier) =>
        (!term ||
          `${supplier.name} ${supplier.code} ${supplier.contact}`.toLowerCase().includes(term)) &&
        (qualification === 'All qualifications' || supplier.qualification === qualification) &&
        (accountStatus === 'All account statuses' || supplier.portalAccess === accountStatus),
    );
  }, [suppliers, query, qualification, accountStatus]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    if (createRequest !== lastCreateRequest.current) {
      lastCreateRequest.current = createRequest;
      setDraft({ ...emptySupplier, id: crypto.randomUUID() });
      setEditing(true);
    }
  }, [createRequest]);

  async function registerSupplier(event: React.FormEvent) {
    event.preventDefault();
    const result = await api.run(() =>
      request<{ supplier: Supplier; delivery: string }>('/api/frontend/supplier-invitations/', {
        method: 'POST',
        body: JSON.stringify({ email: draft.contact.trim() }),
      }),
    );
    if (!result) return;
    api.reload();
    setEditing(false);
    setInviteSent(
      result.delivery === 'console'
        ? 'The verification code was written to the backend console. SMTP inbox delivery is not configured yet.'
        : `Invitation sent to ${result.supplier.contact}.`,
    );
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
<<<<<<< HEAD
    try {
      await download(document.url, document.name);
    } catch (reason) {
      api.setError(reason instanceof Error ? reason.message : 'Unable to download document.');
=======
    if (!managed) return;

    const pdfName = /\.pdf$/i.test(document.name) ? document.name : `${document.name}.pdf`;

    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF();
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.text('GREENHILL SCHOOLS · SUPPLIER QUALIFICATION', 20, 22);
      pdf.setFontSize(18);
      pdf.text(document.label, 20, 40);
      pdf.setDrawColor(220, 224, 232);
      pdf.line(20, 46, 190, 46);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11);
      const rows = [
        ['Supplier', managed.name],
        ['Supplier ID', managed.code],
        ['Business registration', managed.registration || 'Not provided'],
        ['Tax identification number', managed.taxId || 'Not provided'],
        ['Document status', document.status],
      ];
      rows.forEach(([label, value], index) => {
        const y = 62 + index * 14;
        pdf.setTextColor(105, 115, 135);
        pdf.text(label, 20, y);
        pdf.setTextColor(34, 42, 64);
        pdf.setFont('helvetica', 'bold');
        pdf.text(value, 78, y);
        pdf.setFont('helvetica', 'normal');
      });
      pdf.save(pdfName);
    } catch (error) {
      console.error('Unable to generate supplier PDF:', error);
      window.alert('The supplier document could not be downloaded. Please try again.');
>>>>>>> 6d240f08cc035c85223c148bfb9632b49c79fa93
    }
  }

  const summary = {
    qualified: suppliers.filter((supplier) => supplier.qualification === 'Qualified').length,
    reviewing: suppliers.filter((supplier) => supplier.qualification === 'Under review').length,
    expired: suppliers.filter((supplier) => supplier.qualification === 'Documents expired').length,
  };

  return (
    <section className="supplier-section">
      <ApiFeedback {...api} />
      <div className="supplier-filters">
        <label className="search-box">
          <LuSearch size={17} />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search supplier, ID or contact"
          />
        </label>
        <select
          value={qualification}
          onChange={(event) => {
            setQualification(event.target.value);
            setPage(1);
          }}
          aria-label="Filter qualifications"
        >
          <option>All qualifications</option>
          <option>Qualified</option>
          <option>Under review</option>
          <option>Documents expired</option>
        </select>
        <select
          value={accountStatus}
          onChange={(event) => {
            setAccountStatus(event.target.value);
            setPage(1);
          }}
          aria-label="Filter account status"
        >
          <option>All account statuses</option>
          <option>Active</option>
          <option>Invited</option>
          <option>Suspended</option>
        </select>
      </div>
      {inviteSent && (
        <div className="supplier-invite-success" role="status">
          <span>{inviteSent}</span>
          <button onClick={() => setInviteSent('')}>
            <LuX size={15} />
          </button>
        </div>
      )}
      <section className="card supplier-card">
        <div className="card-heading">
          <h2>Supplier registry</h2>
          <span>{filtered.length} suppliers</span>
        </div>
        <div className="overflow-x-auto">
          <table className="supplier-table">
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Category</th>
                <th>Qualification</th>
                <th>Portal access</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((supplier) => (
                <tr key={supplier.id}>
                  <td>
                    <strong>{supplier.name}</strong>
                    <small>
                      {supplier.code} · {supplier.location}
                    </small>
                  </td>
                  <td>{supplier.category}</td>
                  <td
                    className={
                      supplier.qualification === 'Qualified'
                        ? 'success'
                        : supplier.qualification === 'Documents expired'
                          ? 'rejected-status'
                          : 'review-status'
                    }
                  >
                    {supplier.qualification}
                  </td>
                  <td className={supplier.portalAccess === 'Active' ? 'success' : ''}>
                    {supplier.portalAccess}
                  </td>
                  <td>
                    <button className="text-button" onClick={() => setManaged(supplier)}>
                      Manage <LuArrowRight size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="category-pagination">
          <span>
            Showing {filtered.length ? (page - 1) * pageSize + 1 : 0}–
            {Math.min(page * pageSize, filtered.length)} of {filtered.length} suppliers
          </span>
          <div>
            <span>Rows: 5</span>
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
      <section className="card supplier-summary">
        <h2>Keep supplier records ready for procurement</h2>
        <div>
          <article>
            <strong>{summary.qualified} qualified</strong>
            <span>Current qualification documents</span>
          </article>
          <article>
            <strong>{summary.reviewing} under review</strong>
            <span>Awaiting document verification</span>
          </article>
          <article>
            <strong>{summary.expired} documents expired</strong>
            <span>Review before renewing qualification</span>
          </article>
        </div>
        <p>
          Qualification and portal access are managed separately. Suspending access preserves
          supplier history.
        </p>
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
                <h2 id="supplier-dialog-title">Invite supplier</h2>
                <p>
                  Enter the supplier’s email address. We will send a one-time password so they can
                  onboard and complete their own profile.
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
              <p>
                The supplier will provide their business details, contacts, registration information
                and qualification documents using their email and verification code.
              </p>
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </button>
                <button className="primary-button" disabled={api.busy}>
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
                    disabled={api.busy}
                    value={managed.qualification}
                    onChange={(event) =>
                      updateManaged({ qualification: event.target.value as Qualification })
                    }
                  >
                    {['Qualified', 'Under review', 'Documents expired'].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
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
