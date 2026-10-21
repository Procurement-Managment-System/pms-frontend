import { useState } from 'react';
import { LuX } from 'react-icons/lu';
import { PurchaseRequestsSidebar } from '../components/department-head/PurchaseRequestsSidebar.tsx';
import { PurchaseRequestsHeader } from '../components/department-head/PurchaseRequestsHeader.tsx';
import { PurchaseRequestsFilters } from '../components/department-head/PurchaseRequestsFilters.tsx';
import { PurchaseRequestsTable } from '../components/department-head/PurchaseRequestsTable.tsx';
import { PurchaseRequestsGuidance } from '../components/department-head/PurchaseRequestsGuidance.tsx';
import { useDepartmentHeadPurchaseRequests } from '../hooks/department-head/useDepartmentHeadPurchaseRequests.ts';
import type { RequisitionRecord, RequisitionTracking } from '../api/requisitions/requisitions.ts';
import '../styles/department-head/createPurchaseRequest.css';

interface DepartmentHeadPurchaseRequestsPageProps {
  onCreateRequest: () => void;
  onEditDraft: (draftId: number) => void;
  onOpenDelegations?: () => void;
  onOpenDashboard?: () => void;
  onOpenBudgets?: () => void;
  onOpenReports?: () => void;
  dark: boolean;
  toggleTheme: () => void;
  reloadToken: number;
}

export function DepartmentHeadPurchaseRequestsPage({ onCreateRequest, onOpenDelegations, onOpenDashboard, onOpenBudgets, onOpenReports, dark, toggleTheme, reloadToken }: DepartmentHeadPurchaseRequestsPageProps) {
  const requests = useDepartmentHeadPurchaseRequests(reloadToken);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  function navigate(label: string) {
    setMobileNavOpen(false);
    if (label === 'Purchase Requests') return;
    if (label === 'Overview') { onOpenDashboard?.(); return; }
    if (label === 'Create purchase request') { onCreateRequest(); return; }
    if (label === 'Technical specifications') { onOpenDelegations?.(); return; }
    if (label === 'Budgets') { onOpenBudgets?.(); return; }
    if (label === 'Reports') { onOpenReports?.(); return; }
    requests.setNotice(`${label} is shown in the Figma navigation, but its screen design is not available in the Figma context I can access right now. I have not created placeholder page content.`);
  }

  function handleFilterButton() {
    if (requests.filter !== 'All' || requests.department !== 'All departments' || requests.status !== 'All statuses' || requests.search) requests.clearFilters();
    else requests.setNotice('Choose a department or status above to filter the request list.');
  }

  function readComments(record: RequisitionRecord, tracking: RequisitionTracking) {
    requests.setNotice(`Returned request REQ-${String(record.id).padStart(4, '0')}: ${tracking.reviews?.at(-1)?.comment || 'No reviewer comment.'}`);
  }

  return <div className={`purchase-screen department-head-screen dh-purchase-requests ${dark ? 'theme-dark' : 'theme-light'}`}>
    <PurchaseRequestsSidebar dark={dark} approvalCount={requests.approvalCount} mobileOpen={mobileNavOpen} onToggleTheme={toggleTheme} onNavigate={navigate} onCloseMobile={() => setMobileNavOpen(false)} />
    <div className="purchase-content">
      <PurchaseRequestsHeader onOpenMenu={() => setMobileNavOpen((open) => !open)} onNotice={requests.setNotice} onOpenProfile={() => navigate('Profile')} searchValue={requests.search} onSearch={requests.updateSearch} />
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
          error={requests.loadError} firstIndex={requests.firstVisibleIndex} pageSize={requests.pageSize}
          total={requests.visibleRequests.length} currentPage={requests.activePage} pageCount={requests.pageCount}
          onPageChange={requests.setCurrentPage} onReadComments={readComments} onClearFilters={requests.clearFilters}
        />
        <PurchaseRequestsGuidance onShowReturned={() => requests.selectFilter('Returned')} />
      </main>
    </div>
  </div>;
}
