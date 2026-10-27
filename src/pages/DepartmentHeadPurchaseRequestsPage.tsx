import { useState } from 'react';
import { LuX } from 'react-icons/lu';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../components/layout/DepartmentHeadSidebar.tsx';
import { PurchaseRequestsHeader } from '../components/department-head/PurchaseRequestsHeader.tsx';
import { PurchaseRequestsFilters } from '../components/department-head/PurchaseRequestsFilters.tsx';
import { PurchaseRequestsTable } from '../components/department-head/PurchaseRequestsTable.tsx';
import { PurchaseRequestsGuidance } from '../components/department-head/PurchaseRequestsGuidance.tsx';
import { useDepartmentHeadPurchaseRequests } from '../hooks/department-head/useDepartmentHeadPurchaseRequests.ts';
import type { RequisitionRecord, RequisitionTracking } from '../api/requisitions/requisitions.ts';
import '../styles/department-head/createPurchaseRequest.css';
import '../styles/department-head/compactWorkspaceTypography.css';

interface DepartmentHeadPurchaseRequestsPageProps {
  onCreateRequest: () => void;
  onEditDraft?: (draftId: number) => void;
  onOpenRequests?: () => void;
  onViewRequest: (id: number) => void;
  onOpenDashboard?: () => void;
  onOpenApprovals?: () => void;
  onOpenBudgets?: () => void;
  onOpenReports?: () => void;
  onOpenPurchaseOrders?: () => void;
  onOpenHelp?: () => void;
  onOpenProfile?: () => void;
  dark: boolean;
  toggleTheme: () => void;
  reloadToken?: number;
}

export function DepartmentHeadPurchaseRequestsPage({ onCreateRequest, onOpenRequests, onViewRequest, onOpenDashboard, onOpenApprovals, onOpenBudgets, onOpenReports, onOpenPurchaseOrders, onOpenHelp, onOpenProfile, dark, toggleTheme, reloadToken = 0 }: DepartmentHeadPurchaseRequestsPageProps) {
  const requests = useDepartmentHeadPurchaseRequests(reloadToken);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  function navigate(page: DepartmentHeadNavPage) {
    setMobileNavOpen(false);
    if (page === 'requests') { onOpenRequests?.(); return; }
    if (page === 'overview') { onOpenDashboard?.(); return; }
    if (page === 'approvals') { onOpenApprovals?.(); return; }
    if (page === 'budgets') { onOpenBudgets?.(); return; }
    if (page === 'reports') { onOpenReports?.(); return; }
    if (page === 'purchase-orders') { onOpenPurchaseOrders?.(); return; }
    if (page === 'help') { onOpenHelp?.(); return; }
    if (page === 'profile') { onOpenProfile?.(); return; }
  }

  function handleFilterButton() {
    if (requests.filter !== 'All' || requests.department !== 'All departments' || requests.status !== 'All statuses' || requests.search) requests.clearFilters();
    else requests.setNotice('Choose a department or status above to filter the request list.');
  }

  function readComments(record: RequisitionRecord, tracking: RequisitionTracking) {
    requests.setNotice(`Returned request REQ-${String(record.id).padStart(4, '0')}: ${tracking.reviews?.at(-1)?.comment || 'No reviewer comment.'}`);
  }

  return <div className={`purchase-screen department-head-screen dh-purchase-requests-page ${dark ? 'theme-dark' : 'theme-light'}`}>
    <DepartmentHeadSidebar activePage="requests" dark={dark} approvalCount={requests.approvalCount} mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} toggleTheme={toggleTheme} onNavigate={navigate} />
    <div className="purchase-content">
      <PurchaseRequestsHeader onOpenMenu={() => setMobileNavOpen((open) => !open)} onNotice={requests.setNotice} onOpenProfile={() => navigate('profile')} searchValue={requests.search} onSearch={requests.updateSearch} />
      <main className="purchase-main department-head-requests">
        <div className="purchase-heading">
          <div><h1>Purchase Requests</h1><p>Information Technology department • Track requisitions from draft to receipt</p></div>
          <button className="purchase-button purchase-button-primary department-head-create" type="button" onClick={onCreateRequest}><span aria-hidden="true">＋</span> Create purchase request</button>
        </div>

        {requests.notice && <div className="department-head-notice" role="status"><span>{requests.notice}</span><button type="button" aria-label="Dismiss message" onClick={requests.dismissNotice}><LuX size={14} /></button></div>}
        {requests.loadError && <div className="department-head-notice" role="alert">{requests.loadError}</div>}
        {requests.showingSampleData && <div className="department-head-notice" role="status">Showing two sample requests because no live requests are available.</div>}
        {requests.trackingWarning && <div className="department-head-notice" role="status">{requests.trackingWarning}</div>}

        <PurchaseRequestsFilters
          filter={requests.filter} count={requests.sourceRecords.length} search={requests.search}
          department={requests.department} status={requests.status} departments={requests.departments} statuses={requests.statuses}
          onFilter={requests.selectFilter} onSearch={requests.updateSearch} onDepartment={requests.updateDepartment}
          onStatus={requests.updateStatus} onFilterButton={handleFilterButton}
        />
        <PurchaseRequestsTable
          records={requests.pageRequests} trackingById={requests.trackingById} loading={requests.loading}
          error={requests.loadError} showingSampleData={requests.showingSampleData} firstIndex={requests.firstVisibleIndex} pageSize={requests.pageSize}
          total={requests.visibleRequests.length} currentPage={requests.activePage} pageCount={requests.pageCount}
          onPageChange={requests.setCurrentPage} onReadComments={readComments} onClearFilters={requests.clearFilters}
          onViewRequest={onViewRequest}
        />
        <PurchaseRequestsGuidance onShowReturned={() => requests.selectFilter('Returned')} />
      </main>
    </div>
  </div>;
}
