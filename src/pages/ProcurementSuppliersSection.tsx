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
  name: string;
  label: string;
  status: string;
}

interface Supplier {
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

const featuredSuppliers: Supplier[] = [
  {
    id: '1',
    name: 'Nile Office Supplies',
    code: 'SUP-001',
    location: 'Kampala',
    category: 'Stationery',
    contact: 'orders@nileoffice.example',
    qualification: 'Qualified',
    portalAccess: 'Active',
    contactPerson: 'Sarah Namutebi',
    phone: '+256 700 123 456',
    registration: 'REG-001234',
    taxId: '1000001234',
  },
  {
    id: '2',
    name: 'Kampala Technology Ltd',
    code: 'SUP-002',
    location: 'Kampala',
    category: 'ICT equipment',
    contact: 'procurement@kampalatech.ug',
    qualification: 'Under review',
    portalAccess: 'Invited',
    contactPerson: 'Daniel Kato',
    phone: '+256 701 002 002',
    registration: 'REG-002234',
    taxId: '1000002234',
  },
  {
    id: '3',
    name: 'Central Furniture Works',
    code: 'SUP-003',
    location: 'Wakiso',
    category: 'Furniture',
    contact: 'orders@centralfurniture.ug',
    qualification: 'Qualified',
    portalAccess: 'Active',
    contactPerson: 'Grace Nambi',
    phone: '+256 702 003 003',
    registration: 'REG-003234',
    taxId: '1000003234',
  },
  {
    id: '4',
    name: 'Bright Campus Services',
    code: 'SUP-004',
    location: 'Kampala',
    category: 'Cleaning services',
    contact: 'info@brightcampus.ug',
    qualification: 'Documents expired',
    portalAccess: 'Suspended',
    contactPerson: 'Moses Okello',
    phone: '+256 703 004 004',
    registration: 'REG-004234',
    taxId: '1000004234',
  },
  {
    id: '5',
    name: 'Lakeview General Traders',
    code: 'SUP-005',
    location: 'Entebbe',
    category: 'General supplies',
    contact: 'sales@lakeview.ug',
    qualification: 'Qualified',
    portalAccess: 'Invited',
    contactPerson: 'Ruth Aine',
    phone: '+256 704 005 005',
    registration: 'REG-005234',
    taxId: '1000005234',
  },
];

const generatedSuppliers: Supplier[] = Array.from({ length: 43 }, (_, index) => {
  const number = index + 6;
  const qualification: Qualification =
    index < 33 ? 'Qualified' : index < 40 ? 'Under review' : 'Documents expired';
  return {
    id: String(number),
    name: `Registered Supplier ${number}`,
    code: `SUP-${String(number).padStart(3, '0')}`,
    location: index % 2 ? 'Kampala' : 'Wakiso',
    category:
      index % 3 === 0 ? 'Stationery' : index % 3 === 1 ? 'ICT equipment' : 'General supplies',
    contact: `supplier${number}@example.ug`,
    qualification,
    portalAccess:
      qualification === 'Documents expired'
        ? 'Suspended'
        : qualification === 'Under review'
          ? 'Invited'
          : index % 2
            ? 'Active'
            : 'Invited',
    contactPerson: `Supplier Contact ${number}`,
    phone: `+256 700 ${String(number).padStart(3, '0')} ${String(number).padStart(3, '0')}`,
    registration: `REG-${String(number).padStart(6, '0')}`,
    taxId: `100000${String(number).padStart(4, '0')}`,
  };
});

const initialSuppliers = [...featuredSuppliers, ...generatedSuppliers];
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

function SupplierPerformance({ supplier }: { supplier: Supplier }) {
  const seed = Number(supplier.id) || 1;
  const score = 82 + (seed % 15);
  const onTime = 88 + (seed % 10);
  const completion = 94 + (seed % 6);
  const quality = (4 + (seed % 8) / 10).toFixed(1);
  const orders = 12 + (seed % 20);
  const issues = seed % 3;
  return (
    <section className="supplier-performance">
      <div className="performance-heading">
        <h3>Supplier performance</h3>
        <span>
          {score >= 90 ? 'Excellent' : 'Good'} · {score}%
        </span>
      </div>
      <div className="performance-bar">
        <i style={{ width: `${score}%` }} />
      </div>
      <div className="performance-metrics">
        <article>
          <strong>{onTime}%</strong>
          <span>On-time delivery</span>
        </article>
        <article>
          <strong>{completion}%</strong>
          <span>Order completion</span>
        </article>
        <article>
          <strong>{quality}/5</strong>
          <span>Quality rating</span>
        </article>
      </div>
      <div className="performance-summary">
        <span>{orders} purchase orders monitored</span>
        <span className={issues ? 'has-issues' : ''}>
          {issues ? `${issues} delivery issue${issues > 1 ? 's' : ''}` : 'No delivery issues'}
        </span>
      </div>
    </section>
  );
}

export function ProcurementSuppliersSection({ createRequest }: { createRequest: number }) {
  const lastCreateRequest = useRef(createRequest);
  const [suppliers, setSuppliers] = useState(initialSuppliers);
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

  function registerSupplier(event: React.FormEvent) {
    event.preventDefault();
    const email = draft.contact.trim().toLowerCase();
    if (!email) return;
    const nextNumber = suppliers.length + 1;
    const next: Supplier = {
      ...emptySupplier,
      id: draft.id || crypto.randomUUID(),
      name: 'Pending supplier onboarding',
      code: `SUP-${String(nextNumber).padStart(3, '0')}`,
      location: 'Not provided',
      category: 'Not provided',
      contact: email,
      contactPerson: 'Awaiting supplier profile',
      qualification: 'Under review',
      portalAccess: 'Invited',
    };
    setSuppliers((current) => [next, ...current]);
    setEditing(false);
    setInviteSent(email);
  }

  function updateManaged(changes: Partial<Supplier>) {
    if (!managed) return;
    const next = { ...managed, ...changes };
    setManaged(next);
    setSuppliers((current) =>
      current.map((supplier) => (supplier.id === next.id ? next : supplier)),
    );
  }

  function suspendSupplier(event: React.FormEvent) {
    event.preventDefault();
    const reason = suspensionReason.trim();
    if (!suspending || !reason) return;
    updateManaged({ portalAccess: 'Suspended', suspensionReason: reason });
    setSuspending(null);
    setSuspensionReason('');
  }

  async function downloadDocument(document: SupplierDocument) {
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
    }
  }

  const summary = {
    qualified: suppliers.filter((supplier) => supplier.qualification === 'Qualified').length,
    reviewing: suppliers.filter((supplier) => supplier.qualification === 'Under review').length,
    expired: suppliers.filter((supplier) => supplier.qualification === 'Documents expired').length,
  };

  return (
    <section className="supplier-section">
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
          <span>
            Onboarding OTP sent to {inviteSent}. The supplier will complete their profile after
            verification.
          </span>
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
                and qualification documents after signing in.
              </p>
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </button>
                <button className="primary-button">Send onboarding OTP</button>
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
              <div>
                <span>Business registration.pdf</span>
                <b>Verified</b>
                <button
                  className="text-button"
                  onClick={() =>
                    setPreviewDocument({
                      name: 'Business registration.pdf',
                      label: 'Business registration certificate',
                      status: 'Verified',
                    })
                  }
                >
                  Preview
                </button>
              </div>
              <div>
                <span>Tax clearance.pdf</span>
                <b>Valid to 31 Dec 2026</b>
                <button
                  className="text-button"
                  onClick={() =>
                    setPreviewDocument({
                      name: 'Tax clearance.pdf',
                      label: 'Tax clearance certificate',
                      status: 'Valid to 31 Dec 2026',
                    })
                  }
                >
                  Preview
                </button>
              </div>
            </section>
            <dl className="supplier-statuses">
              <div>
                <dt>Qualification</dt>
                <dd className={managed.qualification === 'Qualified' ? 'success' : ''}>
                  {managed.qualification}
                </dd>
              </div>
              <div>
                <dt>Supplier portal</dt>
                <dd>
                  {managed.portalAccess} · {managed.contact}
                </dd>
              </div>
            </dl>
            <SupplierPerformance supplier={managed} />
            <div className="supplier-actions">
              <button
                className="catalogue-edit-button supplier-suspend"
                onClick={() =>
                  managed.portalAccess === 'Suspended'
                    ? updateManaged({ portalAccess: 'Active', suspensionReason: undefined })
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
