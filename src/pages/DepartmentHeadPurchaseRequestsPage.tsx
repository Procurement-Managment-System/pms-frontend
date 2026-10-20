import { BrandLogo } from '../components/brand/BrandLogo.tsx';
import { useMemo, useState } from 'react';
import {
  LuBell,
  LuCalendarDays,
  LuChartColumn,
  LuCircleCheck,
  LuClipboardList,
  LuFileText,
  LuSun,
  LuLayoutDashboard,
  LuListFilter,
  LuSearch,
  LuShoppingCart,
  LuUserRound,
  LuX,
} from 'react-icons/lu';
import '../styles/department-head/createPurchaseRequest.css';

type RequestRecord = {
  id: string;
  item: string;
  quantity: string;
  department: string;
  total: number;
  status: 'Awaiting review' | 'Finance validation' | 'Pending Finance Approval' | 'Returned';
  updated: string;
  emergency: boolean;
  nonCatalogue?: boolean;
  delegateStatus?: 'Awaiting specifications' | 'Completed';
};

const requests: RequestRecord[] = [
  { id: 'GHP-2601', item: 'Teaching laptops', quantity: '10 units', department: 'IT', total: 12500000, status: 'Awaiting review', updated: '12 Mar 2026', emergency: false },
  { id: 'GHP-2602', item: 'Network switches', quantity: '4 units', department: 'IT', total: 8000000, status: 'Finance validation', updated: '11 Mar 2026', emergency: false },
  { id: 'GHP-2603', item: 'Display monitors', quantity: '12 units', department: 'IT', total: 6000000, status: 'Returned', updated: '10 Mar 2026', emergency: false },
  { id: 'GHP-2604', item: 'Backup power', quantity: 'Emergency', department: 'IT', total: 9000000, status: 'Awaiting review', updated: '10 Mar 2026', emergency: true },
];

const filters = ['All', 'Drafts', 'Returned', 'Emergency', 'Submitted'] as const;
type RequestFilter = (typeof filters)[number];

function formatMoney(value: number) {
  return `UGX ${new Intl.NumberFormat('en-UG').format(value)}`;
}

export function DepartmentHeadPurchaseRequestsPage({ onCreateRequest, onOpenDelegations, onOpenDashboard, dark, toggleTheme }: { onCreateRequest: () => void; onOpenDelegations?: () => void; onOpenDashboard?: () => void; dark: boolean; toggleTheme: () => void }) {
  const [filter, setFilter] = useState<RequestFilter>('All');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All departments');
  const [status, setStatus] = useState('All statuses');
  const [selectedRequest, setSelectedRequest] = useState<RequestRecord | null>(() => {
    const id = new URLSearchParams(window.location.search).get('request');
    return requests.find((request) => request.id === id) || null;
  });
  const [notice, setNotice] = useState('');
  const [submittedNonCatalogue] = useState<RequestRecord[]>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem('greenhill.non-catalogue-requests') || '[]') as Array<{
        id?: string; title?: string; department?: string; status?: string; submittedAt?: string;
        delegateStatus?: 'Awaiting specifications' | 'Completed';
        items?: Array<{ description?: string; quantity?: number; unitCost?: number }>;
      }>;
      if (!Array.isArray(saved)) return [];
      return saved.filter((request) => request.status === 'Pending Finance Approval').map((request) => {
        const items = Array.isArray(request.items) ? request.items : [];
        const quantity = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
        const total = items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitCost || 0), 0);
        return {
          id: request.id || 'NCR-000000',
          item: `${request.title || 'Non-catalogue request'}: ${items.map((item) => item.description).filter(Boolean).join(', ')}`,
          quantity: `${quantity} units`,
          department: request.department || 'IT',
          total,
          status: 'Pending Finance Approval' as const,
          updated: request.submittedAt ? new Date(request.submittedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Just now',
          emergency: false,
          nonCatalogue: true,
          delegateStatus: request.delegateStatus,
        };
      });
    } catch {
      return [];
    }
  });

  const navigationGroups = [
    { title: 'MAIN', items: [
      { label: 'Overview', icon: LuLayoutDashboard },
      { label: 'Approvals', icon: LuCircleCheck, badge: '8' },
      { label: 'Purchase Requests', icon: LuClipboardList, current: true },
        { label: 'Technical specifications', icon: LuFileText },
      { label: 'Purchase Orders', icon: LuShoppingCart },
    ] },
    { title: 'FINANCE', items: [{ label: 'Budgets', icon: LuCalendarDays }, { label: 'Reports', icon: LuChartColumn }] },
    { title: 'SETTINGS', items: [{ label: 'Profile', icon: LuUserRound }, { label: 'Help & Support', icon: LuSun }] },
  ];

  const visibleRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...submittedNonCatalogue, ...requests].filter((request) => {
      const matchesTab = filter === 'All'
        || (filter === 'Returned' && request.status === 'Returned')
        || (filter === 'Emergency' && request.emergency)
        || (filter === 'Submitted' && request.status !== 'Returned')
        || (filter === 'Drafts' && false);
      const matchesDepartment = department === 'All departments' || request.department === department;
      const matchesStatus = status === 'All statuses' || request.status === status;
      const matchesSearch = !query || [request.id, request.item, request.department, request.status, request.updated].some((value) => value.toLowerCase().includes(query));
      return matchesTab && matchesDepartment && matchesStatus && matchesSearch;
    });
  }, [department, filter, search, status, submittedNonCatalogue]);

  function clearFilters() {
    setFilter('All');
    setDepartment('All departments');
    setStatus('All statuses');
    setSearch('');
    setNotice('Filters cleared. Showing all purchase requests.');
  }

  function navigate(label: string) {
    if (label === 'Purchase Requests') return;
    if (label === 'Overview') {
      onOpenDashboard?.();
      return;
    }
    if (label === 'Create purchase request') {
      onCreateRequest();
      return;
    }
    if (label === 'Technical specifications') {
      onOpenDelegations?.();
      return;
    }
    setNotice(`${label} is shown in the Figma navigation, but its screen design is not available in the Figma context I can access right now. I have not created placeholder page content.`);
  }

  return (
    <div className={`purchase-screen department-head-screen ${dark ? 'theme-dark' : 'theme-light'}`}>
      <aside className="purchase-sidebar">
        <div className="purchase-brand">
          <BrandLogo decorative />
          <span><strong>GreenHill PMS</strong><small>Smarter Procurement.</small></span>
        </div>
        <nav aria-label="Department Head navigation">
          {navigationGroups.map((group) => (
            <div className="purchase-nav-group" key={group.title}>
              <p className="purchase-nav-label">{group.title}</p>
              {group.items.map(({ label, icon: Icon, current, badge }) => (
                <button className={`purchase-nav-item${current ? ' is-current' : ''}`} type="button" key={label}
                  aria-current={current ? 'page' : undefined} onClick={() => navigate(label)}>
                  <Icon size={16} aria-hidden="true" /><span>{label}</span>{badge && <b className="department-head-nav-badge">{badge}</b>}
                </button>
              ))}
              {group.title === 'FINANCE' && (
                <button
                  className="purchase-theme-setting"
                  type="button"
                  aria-label={`Dark Mode. Switch to ${dark ? 'light' : 'dark'} mode`}
                  aria-pressed={dark}
                  onClick={toggleTheme}
                >
                  <span>Dark Mode</span>
                  <span className={`purchase-mode-switch${dark ? ' is-on' : ''}`} aria-hidden="true"><i /></span>
                </button>
              )}
            </div>
          ))}
        </nav>
        <div className="purchase-sidebar-footer">
          <div className="purchase-profile" aria-label="Signed-in user">
            <span className="purchase-avatar">AT</span><span><strong>Angella Tendo</strong><small>Budget Holder</small></span>
          </div>
        </div>
      </aside>

      <div className="purchase-content">
        <header className="purchase-topbar">
          <label className="purchase-global-search"><span className="sr-only">Search workspace</span>
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, request ID, supplier..." />
          </label>
          <button className="purchase-bell" type="button" aria-label="Notifications" onClick={() => setNotice('You have no notification details in the available Figma screen.')}><LuBell size={18} /></button>
          <div className="purchase-top-profile"><span className="purchase-avatar">AT</span><span><strong>Angella Tendo</strong><small>Department Head</small></span></div>
        </header>

        <main className="purchase-main department-head-requests">
          <div className="purchase-heading">
            <div><p className="department-head-breadcrumb">Department Head / Purchase Requests</p><h1>Purchase Requests</h1><p>Information Technology department • Track requisitions from draft to receipt</p></div>
            <button className="purchase-button purchase-button-primary department-head-create" type="button" onClick={onCreateRequest}><span aria-hidden="true">＋</span> Create purchase request</button>
          </div>

          {notice && <div className="department-head-notice" role="status"><span>{notice}</span><button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}><LuX size={14} /></button></div>}

          <div className="department-head-filter-tabs" role="tablist" aria-label="Filter purchase requests">
            {filters.map((item) => (
              <button type="button" role="tab" aria-selected={filter === item} className={filter === item ? 'is-selected' : ''} key={item} onClick={() => setFilter(item)}>
                {item}{item === 'All' ? ` (${requests.length})` : ''}
              </button>
            ))}
          </div>

          <div className="department-head-search-row">
            <label className="department-head-request-search"><LuSearch size={15} aria-hidden="true" /><span className="sr-only">Search requests</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search requests, catalogue items or requester..." />
            </label>
            <label className="sr-only" htmlFor="request-department-filter">Department</label>
            <select id="request-department-filter" className="department-head-filter-control" value={department} onChange={(event) => setDepartment(event.target.value)}>
              <option value="IT">IT department</option><option value="All departments">All departments</option><option>Clinical Services</option><option>Kitchen Department</option><option>Science Department</option>
            </select>
            <label className="sr-only" htmlFor="request-status-filter">Status</label>
            <select id="request-status-filter" className="department-head-filter-control" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option>All statuses</option><option>Awaiting review</option><option>Finance validation</option><option>Pending Finance Approval</option><option>Returned</option>
            </select>
            <button className="department-head-filter-control department-head-filter-button" type="button" onClick={() => {
              if (filter !== 'All' || department !== 'All departments' || status !== 'All statuses' || search) clearFilters();
              else setNotice('Choose a department or status above to filter the request list.');
            }} title="Filter the request list"><LuListFilter size={14} aria-hidden="true" /> Filter</button>
          </div>

          <section className="department-head-records" aria-label="Purchase requests">
            <div className="department-head-record-header" aria-hidden="true"><span>Request / items</span><span>Department</span><span>Estimated total</span><span>Progress</span><span>Updated</span><span>Action</span></div>
            {visibleRequests.length ? visibleRequests.map((request) => (
              <div className="department-head-record-row" key={request.id}>
                <div className="department-head-request-name"><strong>{request.id}{request.nonCatalogue && <small className="department-head-non-catalogue-flag">Non-catalogue • Finance</small>}{request.delegateStatus && <small className="department-head-delegate-status">Technical specs: {request.delegateStatus}</small>}</strong><span>{request.item} • {request.quantity}</span></div>
                <span>{request.department}</span>
                <strong>{formatMoney(request.total)}</strong>
                <span><b className={`department-head-status status-${request.status.toLowerCase().replaceAll(' ', '-')}`}>{request.status}</b></span>
                <span>{request.updated}</span>
                <button className="department-head-row-action" type="button" onClick={() => setSelectedRequest(request)}>{request.status === 'Returned' ? 'Read comments' : 'View request'}</button>
              </div>
            )) : <div className="department-head-empty department-head-no-results" role="status"><LuFileText size={22} aria-hidden="true" /><strong>No matching purchase requests</strong><p>Change your search or filters to see requests.</p><button className="purchase-button purchase-button-outline" type="button" onClick={clearFilters}>Clear filters</button></div>}
            <div className="department-head-pagination"><span>Showing {visibleRequests.length} of {requests.length} requests within your scope</span><div className="department-head-page-controls"><button type="button" disabled>Previous</button><b>1</b><button type="button" disabled>Next</button></div></div>
          </section>

          <section className="department-head-guidance">
            <article><h2>Drafts and returned requests</h2><div className="department-head-returned-request"><span>GHP-2603</span><strong>Returned • add monitor specifications</strong></div><p>Drafts and returned requests can be edited by the requester. Submitted requests retain their revision history.</p><button className="purchase-button purchase-button-outline" type="button" onClick={() => setSelectedRequest(requests[2])}>Revise returned request</button></article>
            <article><h2>Progress and emergency handling</h2><p>Draft → Submitted → Department / Budget Holder → Finance → Further approval if required → Procurement → PO → Receipt</p><div className="department-head-warning"><strong>ⓘ Emergency is not an approval bypass</strong><p>GHP-2604 includes a service-continuity justification. Availability checks and assigned approval authority still apply.</p></div></article>
          </section>
          <p className="department-head-note">Request creation and approval are separate; you cannot approve a request that you submitted.</p>
        </main>
      </div>

      {selectedRequest && <div className="department-head-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedRequest(null); }}>
        <section className="department-head-detail-modal" role="dialog" aria-modal="true" aria-labelledby="request-detail-title">
          <button className="department-head-modal-close" type="button" aria-label="Close request details" onClick={() => setSelectedRequest(null)}><LuX size={18} /></button>
          <p className="department-head-breadcrumb">Purchase Requests / {selectedRequest.id}</p><h2 id="request-detail-title">{selectedRequest.status === 'Returned' ? 'Returned request' : 'Request details'}</h2>
          <dl><div><dt>Request ID</dt><dd>{selectedRequest.id}</dd></div><div><dt>Item</dt><dd>{selectedRequest.item} · {selectedRequest.quantity}</dd></div>{selectedRequest.nonCatalogue && <div><dt>Request type</dt><dd>Non-catalogue · Finance approval</dd></div>}{selectedRequest.delegateStatus && <div><dt>Technical specifications</dt><dd>{selectedRequest.delegateStatus}</dd></div>}<div><dt>Department</dt><dd>{selectedRequest.department}</dd></div><div><dt>Estimated total</dt><dd>{formatMoney(selectedRequest.total)}</dd></div><div><dt>Progress</dt><dd>{selectedRequest.status}</dd></div><div><dt>Updated</dt><dd>{selectedRequest.updated}</dd></div></dl>
          {selectedRequest.status === 'Returned' && <p className="department-head-detail-note">This request is marked Returned in the Figma list. The returned comment text is not shown in the list design currently available.</p>}
          {selectedRequest.emergency && <p className="department-head-detail-note">Emergency request. Availability checks and assigned approval authority still apply.</p>}
          <button className="purchase-button purchase-button-primary" type="button" onClick={() => setSelectedRequest(null)}>Close</button>
        </section>
      </div>}
    </div>
  );
}
