import { ReviewerFrame } from '../../components/layout/ReviewerFrame.tsx';
import { useReviewerNavigation } from '../../components/layout/reviewerNavigation.ts';
import { ApiNotificationsList } from '../NotificationsPage.tsx';
import '../../styles/reviewer/notifications.css';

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
      <div className="purchase-heading">
        <div>
          <h1>Notifications</h1>
          <p>View and manage all your procurement notifications.</p>
        </div>
      </div>
      <section className="rounded-xl border border-line bg-panel p-5 text-content">
        <ApiNotificationsList
          onOpenRequest={onOpenRequest}
          onOpenDelivery={onOpenRequest}
          eventRole="reviewer"
        />
      </section>
    </ReviewerFrame>
  );
}
