import { DepartmentHeadFrame } from '../../components/layout/DepartmentHeadFrame.tsx';
import { useAccess } from '../../access/useAccess.ts';
import type { DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import RequestDetailsPage from '../RequestDetailsPage.tsx';
import '../../styles/department-head/createPurchaseRequest.css';
import '../../styles/requests/requests.css';

export function DepartmentHeadRequestDetailsPage({
  id,
  dark,
  toggleTheme = () => window.dispatchEvent(new CustomEvent('greenhill:toggle-theme')),
  onBack,
  onEditReturned = () => {},
  onNewRequest,
  canReview = false,
  canReturn = false,
  activeNavPage = 'requests',
  activeRequestItem,
  backLabel,
}: {
  id: number;
  dark: boolean;
  toggleTheme?: () => void;
  onBack: () => void;
  onEditReturned?: (id: number) => void;
  onNewRequest?: () => void;
  canReview?: boolean;
  canReturn?: boolean;
  activeNavPage?: DepartmentHeadNavPage;
  activeRequestItem?: 'my-requests';
  backLabel?: string;
}) {
  const { profile } = useAccess();
  const reviewerMode = profile.label === 'Reviewer';
  return (
    <DepartmentHeadFrame
      dark={dark}
      toggleTheme={toggleTheme}
      activePage={activeNavPage}
      activeRequestItem={activeRequestItem}
      onReselect={onBack}
      className="dh-request-details-shell"
      mainClassName="purchase-main dh-request-details-main"
    >
          <RequestDetailsPage
            requestId={String(id)}
            onBack={onBack}
            onEditReturned={onEditReturned}
            onNewRequest={onNewRequest}
            canReview={canReview}
            canReturn={canReturn}
            reviewMode={canReview}
            approvalReviewDesign={canReview}
            requesterView={!canReview}
            showApprovalHistory
            withoutAuth={false}
            backLabel={backLabel ?? (activeNavPage === 'approvals' ? 'Approvals' : 'Purchase requests')}
            isDepartmentHead
            hideBudgetInformation={reviewerMode}
          />
    </DepartmentHeadFrame>
  );
}
