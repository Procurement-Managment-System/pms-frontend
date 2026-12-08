import { useState } from 'react';
import { DepartmentHeadFrame } from '../components/layout/DepartmentHeadFrame.tsx';
import { ProcurementDashboardDesign } from '../components/layout/ProcurementDashboardDesign.tsx';
import '../styles/department-head/createPurchaseRequest.css';

export function DepartmentDashboardPage({ dark, toggleTheme, onOpenRequests, onNewRequest, onOpenApprovals, onOpenRequest, onReviewRequest }: {
  dark: boolean; toggleTheme: () => void; onOpenRequests: () => void; onOpenApprovals: () => void;
  onNewRequest: () => void; onOpenRequest: (id: string) => void; onReviewRequest?: (id: number) => void;
}) {
  const [approvalCount, setApprovalCount] = useState(0);
  return (
    <DepartmentHeadFrame
      dark={dark}
      toggleTheme={toggleTheme}
      activePage="overview"
      approvalCount={approvalCount}
      mainClassName="purchase-main department-head-requests department-overview"
    >
      <ProcurementDashboardDesign audience="department" onNewRequest={onNewRequest} onApprovals={onOpenApprovals} onRequests={onOpenRequests} onOpenRequest={onOpenRequest} onReviewRequest={onReviewRequest} onPendingApprovalsCount={setApprovalCount} />
    </DepartmentHeadFrame>
  );
}
