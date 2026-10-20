import { BrandLogo } from '../components/brand/BrandLogo.tsx';
import { useEffect, useMemo, useState } from 'react';
import { useDepartmentHeadPreviewControl } from '../access/DepartmentHeadPreviewContext.ts';
import { requisitionsApi, type RequisitionRecord, type RequisitionTracking } from '../api/requisitions/requisitions.ts';
import {
  matchesRequestFilter,
  requestListFilters,
  requestStatusLabel,
  type RequestListFilter,
} from '../utils/departmentHeadRequisition.ts';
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

const REQUESTS_PER_PAGE = 10;

function requestCode(id: number) {
  return `REQ-${String(id).padStart(4, '0')}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Unknown'
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function itemSummary(record: RequisitionRecord) {
  if (record.items.length === 0) return 'No items added';
  return record.items.map((item) => item.catalogue_item_name || 'Catalogue item').join(', ');
}

function itemQuantity(record: RequisitionRecord) {
  const quantity = record.items.reduce((total, item) => total + item.quantity, 0);
  return `${quantity} ${quantity === 1 ? 'item' : 'items'}`;
}

export function DepartmentHeadPurchaseRequestsPage({ onCreateRequest, onEditDraft, onOpenDelegations, onOpenDashboard, dark, toggleTheme, reloadToken }: { onCreateRequest: () => void; onEditDraft: (draftId: number) => void; onOpenDelegations?: () => void; onOpenDashboard?: () => void; dark: boolean; toggleTheme: () => void; reloadToken: number }) {
  const previewControl = useDepartmentHeadPreviewControl();
  const [filter, setFilter] = useState<RequestListFilter>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All departments');
  const [status, setStatus] = useState('All statuses');
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [trackingById, setTrackingById] = useState<Record<number, RequisitionTracking>>({});
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [trackingWarning, setTrackingWarning] = useState('');
  const [notice, setNotice] = useState('');
  const selectedRequest = records.find((record) => record.id === selectedRequestId) ?? null;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    setTrackingWarning('');

    void requisitionsApi.list(controller.signal)
      .then(async (requisitions) => {
        if (controller.signal.aborted) return;
        setRecords(requisitions);
        const trackingResults = await Promise.allSettled(
          requisitions.map((record) => requisitionsApi.tracking(record.id, controller.signal)),
        );
        if (controller.signal.aborted) return;

        const tracking: Record<number, RequisitionTracking> = {};
        let failedTrackingCount = 0;
        trackingResults.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            const record = requisitions[index];
            if (record) tracking[record.id] = result.value;
          } else {
            failedTrackingCount += 1;
          }
        });
        setTrackingById(tracking);
        if (failedTrackingCount > 0) {
          setTrackingWarning('Some tracking details could not be loaded. Returned-request filtering may be incomplete.');
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError(error instanceof Error ? error.message : 'Purchase requests could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [reloadToken]);

  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get('request'));
    if (Number.isInteger(id) && id > 0 && records.some((record) => record.id === id)) {
      setSelectedRequestId(id);
    }
  }, [records]);

  const approvalCount = records.filter(
    (record) => record.status === 'SUBMITTED' && record.current_level !== null,
  ).length;
  const departments = [...new Map(
    records
      .filter((record) => record.department !== null)
      .map((record) => [String(record.department), record.department_name || `Department ${record.department}`]),
  )];
  const statuses = [...new Set(records.map((record) => requestStatusLabel(record, trackingById[record.id])))];

  const navigationGroups = [
    { title: 'MAIN', items: [
      { label: 'Overview', icon: LuLayoutDashboard },
      { label: 'Approvals', icon: LuCircleCheck, badge: approvalCount },
      { label: 'Purchase Requests', icon: LuClipboardList, current: true },
        { label: 'Technical specifications', icon: LuFileText },
      { label: 'Purchase Orders', icon: LuShoppingCart },
    ] },
    { title: 'FINANCE', items: [{ label: 'Budgets', icon: LuCalendarDays }, { label: 'Reports', icon: LuChartColumn }] },
    { title: 'SETTINGS', items: [{ label: 'Profile', icon: LuUserRound }, { label: 'Help & Support', icon: LuSun }] },
  ];

  const visibleRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return records.filter((record) => {
      const tracking = trackingById[record.id];
      const statusLabel = requestStatusLabel(record, tracking);
      const matchesDepartment = department === 'All departments' || String(record.department) === department;
      const matchesStatus = status === 'All statuses' || statusLabel === status;
      const matchesSearch = !query || [
        requestCode(record.id),
        record.title,
        record.department_name || '',
        String(record.requester),
        itemSummary(record),
        statusLabel,
      ].some((value) => value.toLowerCase().includes(query));
      return matchesRequestFilter(record, filter, tracking) && matchesDepartment && matchesStatus && matchesSearch;
    });
  }, [department, filter, records, search, status, trackingById]);

  const pageCount = Math.max(1, Math.ceil(visibleRequests.length / REQUESTS_PER_PAGE));
  const activePage = Math.min(currentPage, pageCount);
  const firstVisibleIndex = (activePage - 1) * REQUESTS_PER_PAGE;
  const pageRequests = visibleRequests.slice(firstVisibleIndex, firstVisibleIndex + REQUESTS_PER_PAGE);

  function clearFilters() {
    setFilter('All');
    setCurrentPage(1);
    setDepartment('All departments');
    setStatus('All statuses');
    setSearch('');
    setNotice('Filters cleared. Showing all purchase requests.');
  }

  function setRequestFilter(nextFilter: RequestListFilter) {
    setFilter(nextFilter);
    setCurrentPage(1);
    setNotice('');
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
                  <Icon size={16} aria-hidden="true" /><span>{label}</span>{badge !== undefined && badge > 0 && <b className="department-head-nav-badge">{badge}</b>}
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
          {previewControl}
          <button className="purchase-bell" type="button" aria-label="Notifications" onClick={() => setNotice('You have no notification details in the available Figma screen.')}><LuBell size={18} /></button>
          <div className="purchase-top-profile"><span className="purchase-avatar">AT</span><span><strong>Angella Tendo</strong><small>Department Head</small></span></div>
        </header>

        <main className="purchase-main department-head-requests">
          <div className="purchase-heading">
            <div><p className="department-head-breadcrumb">Department Head / Purchase Requests</p><h1>Purchase Requests</h1><p>Information Technology department • Track requisitions from draft to receipt</p></div>
            <button className="purchase-button purchase-button-primary department-head-create" type="button" onClick={onCreateRequest}><span aria-hidden="true">＋</span> Create purchase request</button>
          </div>

          {notice && <div className="department-head-notice" role="status"><span>{notice}</span><button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}><LuX size={14} /></button></div>}

          {loadError && <div className="department-head-notice" role="alert">{loadError}</div>}
          {trackingWarning && <div className="department-head-notice" role="status">{trackingWarning}</div>}

          <div className="department-head-filter-tabs" role="tablist" aria-label="Filter purchase requests">
            {requestListFilters.map((item) => (
              <button type="button" role="tab" aria-selected={filter === item} className={filter === item ? 'is-selected' : ''} key={item} onClick={() => setRequestFilter(item)}>
                {item}{item === 'All' ? ` (${records.length})` : ''}
              </button>
            ))}
          </div>

          <div className="department-head-search-row">
            <label className="department-head-request-search"><LuSearch size={15} aria-hidden="true" /><span className="sr-only">Search requests</span>
              <input value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }} placeholder="Search requests, items or requester ID..." />
            </label>
            <label className="sr-only" htmlFor="request-department-filter">Department</label>
            <select id="request-department-filter" className="department-head-filter-control" value={department} onChange={(event) => { setDepartment(event.target.value); setCurrentPage(1); }}>
              <option value="All departments">All departments</option>
              {departments.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <label className="sr-only" htmlFor="request-status-filter">Status</label>
            <select id="request-status-filter" className="department-head-filter-control" value={status} onChange={(event) => { setStatus(event.target.value); setCurrentPage(1); }}>
              <option>All statuses</option>
              {statuses.map((statusLabel) => <option key={statusLabel}>{statusLabel}</option>)}
            </select>
            <button className="department-head-filter-control department-head-filter-button" type="button" onClick={() => {
              if (filter !== 'All' || department !== 'All departments' || status !== 'All statuses' || search) clearFilters();
              else setNotice('Choose a department or status above to filter the request list.');
            }} title="Filter the request list"><LuListFilter size={14} aria-hidden="true" /> Filter</button>
          </div>

          <section className="department-head-records" aria-label="Purchase requests">
            <div className="department-head-record-header" aria-hidden="true"><span>Request / items</span><span>Department</span><span>Quantity</span><span>Progress</span><span>Updated</span><span>Action</span></div>
            {loading ? <div className="department-head-empty" role="status"><strong>Loading purchase requests…</strong></div> :
              loadError ? <div className="department-head-empty" role="alert"><strong>Requests could not be loaded</strong><p>{loadError}</p></div> :
              visibleRequests.length ? pageRequests.map((request) => {
                const tracking = trackingById[request.id];
                const statusLabel = requestStatusLabel(request, tracking);
                return (
              <div className="department-head-record-row" key={request.id}>
                <div className="department-head-request-name"><strong>{requestCode(request.id)}</strong><span>{request.title} • {itemSummary(request)}</span></div>
                <span>{request.department_name || 'Department not set'}</span>
                <span>{itemQuantity(request)}</span>
                <span><b className={`department-head-status status-${statusLabel.toLowerCase().replaceAll(' ', '-')}`}>{statusLabel}</b></span>
                <span>{formatDate(request.updated_at)}</span>
                <button className="department-head-row-action" type="button" onClick={() => setSelectedRequestId(request.id)}>{tracking?.needs_changes ? 'Read comments' : 'View request'}</button>
              </div>
            );
              }) : <div className="department-head-empty department-head-no-results" role="status"><LuFileText size={22} aria-hidden="true" /><strong>No matching purchase requests</strong><p>Change your search or filters to see requests.</p><button className="purchase-button purchase-button-outline" type="button" onClick={clearFilters}>Clear filters</button></div>}
            {!loading && !loadError && visibleRequests.length > 0 && (
              <div className="department-head-pagination">
                <span>
                  Showing {firstVisibleIndex + 1}–{Math.min(firstVisibleIndex + REQUESTS_PER_PAGE, visibleRequests.length)} of {visibleRequests.length} requests
                </span>
                <div className="department-head-page-controls" aria-label="Requests table pages">
                  <button type="button" onClick={() => setCurrentPage(activePage - 1)} disabled={activePage <= 1}>
                    Previous
                  </button>
                  <b aria-current="page">{activePage} / {pageCount}</b>
                  <button type="button" onClick={() => setCurrentPage(activePage + 1)} disabled={activePage >= pageCount}>
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="department-head-guidance">
            <article><h2>Drafts and returned requests</h2><p>Drafts and returned requests can be edited by the requester. Submitted requests retain their revision history.</p><button className="purchase-button purchase-button-outline" type="button" onClick={() => setRequestFilter('Returned')}>Show returned requests</button></article>
            <article><h2>Progress and emergency handling</h2><p>Track each requisition from draft through submission, approval and receipt.</p><div className="department-head-warning"><strong>Emergency is not an approval bypass</strong><p>Emergency requisitions still follow the assigned approval process.</p></div></article>
          </section>
          <p className="department-head-note">Request creation and approval are separate; you cannot approve a request that you submitted.</p>
        </main>
      </div>

      {selectedRequest && <div className="department-head-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedRequestId(null); }}>
        <section className="department-head-detail-modal" role="dialog" aria-modal="true" aria-labelledby="request-detail-title">
          <button className="department-head-modal-close" type="button" aria-label="Close request details" onClick={() => setSelectedRequestId(null)}><LuX size={18} /></button>
          <p className="department-head-breadcrumb">Purchase Requests / {requestCode(selectedRequest.id)}</p><h2 id="request-detail-title">{selectedRequest.title}</h2>
          <dl>
            <div><dt>Request ID</dt><dd>{requestCode(selectedRequest.id)}</dd></div>
            <div><dt>Department</dt><dd>{selectedRequest.department_name || 'Department not set'}</dd></div>
            <div><dt>Request type</dt><dd>{selectedRequest.request_type_display || selectedRequest.request_type}</dd></div>
            <div><dt>Status</dt><dd>{requestStatusLabel(selectedRequest, trackingById[selectedRequest.id])}</dd></div>
            <div><dt>Approval stage</dt><dd>{selectedRequest.current_level_name || 'Not assigned'}</dd></div>
            <div><dt>Emergency</dt><dd>{selectedRequest.is_emergency ? 'Yes' : 'No'}</dd></div>
            <div><dt>Submitted</dt><dd>{selectedRequest.submitted_at ? formatDate(selectedRequest.submitted_at) : 'Not submitted'}</dd></div>
            <div><dt>Last updated</dt><dd>{formatDate(selectedRequest.updated_at)}</dd></div>
          </dl>
          <h3>Items</h3>
          <ul>{selectedRequest.items.length > 0 ? selectedRequest.items.map((item) => (
            <li key={item.id}>{item.catalogue_item_name || 'Catalogue item'} · Quantity: {item.quantity}{item.notes ? ` · ${item.notes}` : ''}</li>
          )) : <li>No items added</li>}</ul>
          {selectedRequest.is_emergency && <p className="department-head-detail-note">{selectedRequest.emergency_justification || 'Emergency request. Availability checks and assigned approval authority still apply.'}</p>}
          {trackingById[selectedRequest.id]?.reviews?.map((review) => (
            <p className="department-head-detail-note" key={review.id}>
              {review.decision_display}: {review.comment || 'No comment'} · {formatDate(review.created_at)}
            </p>
          ))}
          <div className="department-head-detail-actions">
            {selectedRequest.status === 'DRAFT' && (
              <button className="purchase-button purchase-button-primary" type="button" onClick={() => {
                const draftId = selectedRequest.id;
                setSelectedRequestId(null);
                onEditDraft(draftId);
              }}>Edit draft</button>
            )}
            <button className="purchase-button purchase-button-outline" type="button" onClick={() => setSelectedRequestId(null)}>Close</button>
          </div>
        </section>
      </div>}
    </div>
  );
}
