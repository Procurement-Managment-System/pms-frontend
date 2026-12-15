import { useState } from 'react';
import { ReviewerFrame } from '../components/layout/ReviewerFrame.tsx';
import { ProcurementDashboardDesign } from '../components/layout/ProcurementDashboardDesign.tsx';
import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { useCurrentTime } from '../hooks/useCurrentTime.ts';
import { formatGreeting } from '../lib/format/index.ts';

export function ReviewerDashboardPage({ dark, toggleTheme, onOpenRequests, onOpenRequest, onReviewRequest }: {
  dark: boolean;
  toggleTheme: () => void;
  onOpenRequests?: () => void;
  onOpenRequest?: (id: string) => void;
  onReviewRequest?: (id: number) => void;
}) {
  const [approvalCount, setApprovalCount] = useState(0);
  const sessionUser = useCurrentSessionUser();
  const greeting = formatGreeting(useCurrentTime());
  const reviewerName = sessionUser?.name.trim() || 'Reviewer';
  return (
    <ReviewerFrame
      dark={dark}
      toggleTheme={toggleTheme}
      activePage="overview"
      approvalCount={approvalCount}
      mainClassName="purchase-main department-head-requests department-overview"
    >
      <header className="mx-auto w-full max-w-[1500px] px-4 pt-4 text-content sm:px-6">
        <p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted">MY WORKSPACE</p>
        <h1 className="mb-1 mt-2 text-3xl font-bold tracking-tight">{greeting}, {reviewerName}</h1>
        <p className="m-0 text-sm text-muted">Review requests assigned to your school, section, department, or request type.</p>
      </header>
      <ProcurementDashboardDesign
        audience="department"
        showHeader={false}
        onApprovals={onOpenRequests}
        onRequests={onOpenRequests}
        onOpenRequest={onOpenRequest}
        onReviewRequest={onReviewRequest}
        onPendingApprovalsCount={setApprovalCount}
      />
    </ReviewerFrame>
  );
}
