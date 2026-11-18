import { LuX } from 'react-icons/lu';
import { DepartmentHeadFrame } from '../components/layout/DepartmentHeadFrame.tsx';
import { PurchaseRequestsFilters } from '../components/department-head/PurchaseRequestsFilters.tsx';
import { PurchaseRequestsTable } from '../components/department-head/PurchaseRequestsTable.tsx';
import { useDepartmentHeadPurchaseRequests } from '../hooks/department-head/useDepartmentHeadPurchaseRequests.ts';
import { requestStatusLabel } from '../utils/departmentHeadRequisition.ts';
import '../styles/department-head/createPurchaseRequest.css';
import '../styles/department-head/compactWorkspaceTypography.css';

interface DepartmentHeadPurchaseRequestsPageProps {
  onCreateRequest: () => void;
  onEditDraft?: (draftId: number) => void;
  onViewRequest: (id: number, demo?: boolean) => void;
  dark: boolean;
  toggleTheme: () => void;
  reloadToken?: number;
  demoMode?: boolean;
}



export function DepartmentHeadPurchaseRequestsPage({ onCreateRequest, onViewRequest, dark, toggleTheme, reloadToken = 0, demoMode = false }: DepartmentHeadPurchaseRequestsPageProps) {
  const requests = useDepartmentHeadPurchaseRequests(reloadToken, demoMode);
  const requestCounts = {
    All: requests.sourceRecords.length,
    Pending: requests.sourceRecords.filter((record) => record.status === 'SUBMITTED' && !requests.trackingById[record.id]?.needs_changes).length,
    Approved: requests.sourceRecords.filter((record) => record.status === 'APPROVED' && !requests.trackingById[record.id]?.needs_changes).length,
    Rejected: requests.sourceRecords.filter((record) => requestStatusLabel(record, requests.trackingById[record.id]) === 'Rejected').length,
  };

  return <DepartmentHeadFrame
    dark={dark}
    toggleTheme={toggleTheme}
    activePage="requests"
    approvalCount={requests.approvalCount}
    className="dh-purchase-requests-page"
    header={{ demoMode, onNotice: requests.setNotice, searchValue: requests.search, onSearch: requests.updateSearch }}
    mainClassName="purchase-main department-head-requests"
  >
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
  </DepartmentHeadFrame>;
}
