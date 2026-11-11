import { useState } from 'react';
import { LuX } from 'react-icons/lu';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../components/layout/DepartmentHeadSidebar.tsx';
import { PurchaseRequestsHeader } from '../components/department-head/PurchaseRequestsHeader.tsx';
import { PurchaseRequestsFilters } from '../components/department-head/PurchaseRequestsFilters.tsx';
import { PurchaseRequestsTable } from '../components/department-head/PurchaseRequestsTable.tsx';
import { useDepartmentHeadPurchaseRequests } from '../hooks/department-head/useDepartmentHeadPurchaseRequests.ts';
import { requestStatusLabel } from '../utils/departmentHeadRequisition.ts';
import '../styles/department-head/createPurchaseRequest.css';
import '../styles/department-head/compactWorkspaceTypography.css';

interface DepartmentHeadPurchaseRequestsPageProps {
  onCreateRequest: () => void;
  onEditDraft?: (draftId: number) => void;
  onOpenRequests?: () => void;
  onViewRequest: (id: number, demo?: boolean) => void;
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
  demoMode?: boolean;
}



export function DepartmentHeadPurchaseRequestsPage({ onCreateRequest, onOpenRequests, onViewRequest, onOpenDashboard, onOpenApprovals, onOpenBudgets, onOpenReports, onOpenPurchaseOrders, onOpenHelp, onOpenProfile, dark, toggleTheme, reloadToken = 0, demoMode = false }: DepartmentHeadPurchaseRequestsPageProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const requests = useDepartmentHeadPurchaseRequests(reloadToken, demoMode);
  const requestCounts = {
    All: requests.sourceRecords.length,
    Pending: requests.sourceRecords.filter((record) => record.status === 'SUBMITTED' && !requests.trackingById[record.id]?.needs_changes).length,
    Approved: requests.sourceRecords.filter((record) => record.status === 'APPROVED' && !requests.trackingById[record.id]?.needs_changes).length,
    Rejected: requests.sourceRecords.filter((record) => requestStatusLabel(record, requests.trackingById[record.id]) === 'Rejected').length,
  };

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

  return <div className={`purchase-screen department-head-screen dh-purchase-requests-page ${dark ? 'theme-dark' : 'theme-light'}`}>
    <DepartmentHeadSidebar activePage="requests" dark={dark} approvalCount={requests.approvalCount} mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} toggleTheme={toggleTheme} onNavigate={navigate} />
    <div className="purchase-content">
      <PurchaseRequestsHeader demoMode={demoMode} onOpenMenu={() => setMobileNavOpen((open) => !open)} onNotice={requests.setNotice} onOpenProfile={() => navigate('profile')} searchValue={requests.search} onSearch={requests.updateSearch} />
      <main className="purchase-main department-head-requests">
        <div className="purchase-heading">
          <div><h1>Purchase Requests</h1><p>Create and manage purchase requests.</p></div>
          <button className="purchase-button purchase-button-primary department-head-create" type="button" onClick={onCreateRequest}><span aria-hidden="true">＋</span> New Request</button>
        </div>

        {requests.notice && <div className="department-head-notice" role="status"><span>{requests.notice}</span><button type="button" aria-label="Dismiss message" onClick={requests.dismissNotice}><LuX size={14} /></button></div>}
        {requests.loadError && <div className="department-head-notice" role="alert">{requests.loadError}</div>}
        {requests.trackingWarning && <div className="department-head-notice" role="status">{requests.trackingWarning}</div>}

        <PurchaseRequestsFilters
          filter={requests.filter} counts={requestCounts} search={requests.search}
          department={requests.department} departments={requests.departments}
          onFilter={requests.selectFilter} onSearch={requests.updateSearch} onDepartment={requests.updateDepartment}
        />
        <PurchaseRequestsTable
          records={requests.pageRequests} trackingById={requests.trackingById} loading={requests.loading}
          error={requests.loadError} firstIndex={requests.firstVisibleIndex} pageSize={requests.pageSize}
          total={requests.visibleRequests.length} currentPage={requests.activePage} pageCount={requests.pageCount}
          onPageChange={requests.setCurrentPage} onClearFilters={requests.clearFilters}
          onRetry={requests.retry}
         onViewRequest={(id) => onViewRequest(id, demoMode)}
        />
      </main>
    </div>
  </div>;
}
