import { useState } from 'react';
import { PageHeader } from '../design-system/index.ts';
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
      <PageHeader
        title={`${greeting}, ${reviewerName}`}
        description="Review requests assigned to your school, section, department, or request type."
        className="mx-auto w-full"
      />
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
