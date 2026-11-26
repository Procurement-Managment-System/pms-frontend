import { LuClock3 } from 'react-icons/lu';
import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { useAccess } from '../access/useAccess.ts';
import { DashboardLayout } from '../components/admin-dashboard/DashboardLayout.tsx';
import { DashboardFilters } from '../components/admin-dashboard/DashboardFilters.tsx';
import { DashboardStats } from '../components/admin-dashboard/DashboardStats.tsx';
import { DashboardFrame, DashboardPanel } from '../design-system/index.ts';
import { ConfigurationOverview } from '../components/system-admin/ConfigurationWorkspace.tsx';
import { DashboardPage, type DashboardPageProps } from './DashboardPage.tsx';
import { RequesterDashboardPage } from './RequesterDashboardPage.tsx';
import { SupplierDashboard } from './SupplierDashboard.tsx';
import { ProcurementOfficerDashboard } from './ProcurementOfficerDashboard.tsx';
import { dashboardContent } from '../design-system/content.ts';

type Props = Omit<DashboardPageProps, 'procurementView'> & { onViewRequest?: (id: number) => void };

/** New non-approving roles inherit the same frame until their live content is wired. */
export function NonApproverDashboardPage(props: Props) {
  const { profile } = useAccess();
  const sessionUser = useCurrentSessionUser();
  const firstName = (sessionUser?.name || props.data.profile.name || '').trim().split(/\s+/)[0];
  const hour = Number(
    new Intl.DateTimeFormat('en', {
      timeZone: 'Africa/Kampala',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(new Date()),
  );
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const dashboardTitle = `${greeting}${firstName ? `, ${firstName}` : ''}`;
  switch (profile.id) {
    case 'system-admin':
      return (
        <DashboardFrame {...dashboardContent.admin} title={dashboardTitle} className="admin-dashboard-pilot">
          <DashboardPage {...props} />
          <ConfigurationOverview navigate={props.navigate} />
        </DashboardFrame>
      );
    case 'general-user':
      return (
        <RequesterDashboardPage
          navigate={props.navigate}
          onViewRequest={props.onViewRequest}
          profileName={props.data.profile.name}
        />
      );
    case 'procurement-officer':
      return <ProcurementOfficerDashboard navigate={props.navigate} />;
    case 'supplier':
      return <SupplierDashboard navigate={props.navigate} />;
    default:
      return <PendingDashboard label={profile.label} />;
  }
}

function PendingDashboard({ label }: { label: string }) {
  const unavailablePanel = (name: string) => (
    <DashboardPanel title={name}>
      <p>No dashboard content is available yet.</p>
    </DashboardPanel>
  );
  return (
    <DashboardLayout
      title={`${label} dashboard`}
      panels={{
        filters: (
          <DashboardFilters>
            <p>Dashboard filters are not available yet.</p>
          </DashboardFilters>
        ),
        statistics: (
          <DashboardStats
            cards={Array.from({ length: 4 }, (_, index) => ({
              label: `Statistic ${index + 1} unavailable`,
              value: '\u2014',
              icon: LuClock3,
              note: 'This role has no dashboard data source yet.',
            }))}
          />
        ),
        activity: (
          <DashboardPanel title={`${label} screens are coming soon`}>
            <p>
              This role is listed for planning, but its workspace has not been built yet. When its
              screens are ready, add their pages and capabilities to the shared role profile.
            </p>
          </DashboardPanel>
        ),
        modules: unavailablePanel('Activity by module'),
        overview: unavailablePanel('Activity overview'),
        users: unavailablePanel('Activity'),
        recent: unavailablePanel('Recent activity'),
        accounts: unavailablePanel('Overview'),
        configuration: unavailablePanel('Summary'),
      }}
    />
  );
}
