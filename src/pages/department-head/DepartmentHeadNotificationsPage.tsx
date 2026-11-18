import { DepartmentHeadFrame } from '../../components/layout/DepartmentHeadFrame.tsx';
import { useDepartmentHeadNavigation } from '../../components/layout/departmentHeadNavigation.ts';
import { ApiNotificationsList } from '../NotificationsPage.tsx';
import '../../styles/department-head/notifications.css';

type DepartmentHeadNotificationsPageProps = {
  dark: boolean;
  toggleTheme: () => void;
  onOpenRequest: (id: number) => void;
};

export function DepartmentHeadNotificationsPage({
  dark,
  toggleTheme,
  onOpenRequest,
}: DepartmentHeadNotificationsPageProps) {
  const navigate = useDepartmentHeadNavigation();
  return (
    <DepartmentHeadFrame
      dark={dark}
      toggleTheme={toggleTheme}
      activePage="overview"
      // Notifications sit under Overview, so Overview still opens the dashboard from here.
      onReselect={() => navigate?.('overview')}
      className="dh-notifications-page"
      header={{ showSearch: false, alignControlsRight: true }}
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
          eventRole="department-head"
        />
      </section>
    </DepartmentHeadFrame>
  );
}
