import { ReviewerFrame } from '../../components/layout/ReviewerFrame.tsx';
import { useAccess } from '../../access/useAccess.ts';
import type { ReviewerNavPage } from '../../components/layout/ReviewerSidebar.tsx';
import RequestDetailsPage from '../RequestDetailsPage.tsx';
import '../../styles/reviewer/createPurchaseRequest.css';
import '../../styles/requests/requests.css';

export function ReviewerRequestDetailsPage({
  id,
  dark,
  toggleTheme = () => window.dispatchEvent(new CustomEvent('greenhill:toggle-theme')),
  onBack,
  onEditReturned = () => {},
  onNewRequest,
  onOpenRequest,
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
  onOpenRequest?: (id: number) => void;
  canReview?: boolean;
  canReturn?: boolean;
  activeNavPage?: ReviewerNavPage;
  activeRequestItem?: 'my-requests';
  backLabel?: string;
}) {
  const { profile } = useAccess();
  const reviewerMode = profile.label === 'Reviewer';
  return (
    <ReviewerFrame
      dark={dark}
      toggleTheme={toggleTheme}
      activePage={activeNavPage}
      activeRequestItem={activeRequestItem}
      onReselect={onBack}
      className="reviewer-request-details-shell"
      mainClassName="purchase-main reviewer-request-details-main"
    >
          <RequestDetailsPage
            requestId={String(id)}
            onBack={onBack}
            onEditReturned={onEditReturned}
            onNewRequest={onNewRequest}
            onOpenRequest={onOpenRequest}
            canReview={canReview}
            canReturn={canReturn}
            reviewMode={canReview}
            approvalReviewDesign={canReview}
            requesterView={!canReview}
            showApprovalHistory
            withoutAuth={false}
            backLabel={backLabel ?? (activeNavPage === 'approvals' ? 'Approvals' : 'Purchase requests')}
            isReviewer
            hideBudgetInformation={reviewerMode}
          />
    </ReviewerFrame>
  );
}
