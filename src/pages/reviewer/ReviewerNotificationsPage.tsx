import { ReviewerFrame } from '../../components/layout/ReviewerFrame.tsx';
import { useReviewerNavigation } from '../../components/layout/reviewerNavigation.ts';
import { ApiNotificationsList } from '../NotificationsPage.tsx';

type ReviewerNotificationsPageProps = {
  dark: boolean;
  toggleTheme: () => void;
  onOpenRequest: (id: number) => void;
};

export function ReviewerNotificationsPage({
  dark,
  toggleTheme,
  onOpenRequest,
}: ReviewerNotificationsPageProps) {
  const navigate = useReviewerNavigation();
  return (
    <ReviewerFrame
      dark={dark}
      toggleTheme={toggleTheme}
      activePage="overview"
      // Notifications sit under Overview, so Overview still opens the dashboard from here.
      onReselect={() => navigate?.('overview')}
      className="reviewer-notifications-page"
      mainClassName="purchase-main"
    >
      <ApiNotificationsList
        onOpenRequest={onOpenRequest}
        onOpenDelivery={onOpenRequest}
        pageHeading
        showAssignedApprovals={false}
      />
    </ReviewerFrame>
  );
}
