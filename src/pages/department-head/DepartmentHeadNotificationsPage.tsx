import { useState } from 'react';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import { DepartmentHeadHeader } from '../../components/layout/DepartmentHeadHeader.tsx';
import { ApiNotificationsList } from '../NotificationsPage.tsx';
import '../../styles/department-head/notifications.css';

type DepartmentHeadNotificationsPageProps = {
  dark: boolean;
  toggleTheme: () => void;
  onNavigate: (page: DepartmentHeadNavPage) => void;
  onOpenRequest: (id: number) => void;
};

export function DepartmentHeadNotificationsPage({
  dark,
  toggleTheme,
  onNavigate,
  onOpenRequest,
}: DepartmentHeadNotificationsPageProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className={`purchase-screen department-head-screen dh-notifications-page ${dark ? 'theme-dark' : 'theme-light'}`}>
      <DepartmentHeadSidebar
        activePage="overview"
        dark={dark}
        toggleTheme={toggleTheme}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onNavigate={onNavigate}
      />
      <div className="purchase-content">
        <DepartmentHeadHeader
          showSearch={false}
          alignControlsRight
          onOpenMenu={() => setMobileNavOpen((open) => !open)}
        />
        <main className="purchase-main">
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
        </main>
      </div>
    </div>
  );
}
