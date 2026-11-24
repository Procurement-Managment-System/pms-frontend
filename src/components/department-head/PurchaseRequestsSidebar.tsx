import {
  LuCalendarDays,
  LuChartColumn,
  LuCircleCheck,
  LuClipboardList,
  LuFileText,
  LuLayoutDashboard,
} from 'react-icons/lu';
import { Sidebar } from '../layout/sidebar/index.ts';
import { roleProfiles } from '../../access/roleProfiles.ts';

/** Compatibility adapter for older Department Head pages; uses the shared sidebar. */
export function PurchaseRequestsSidebar({
  dark,
  approvalCount,
  mobileOpen,
  currentPage = 'Purchase Requests',
  onToggleTheme,
  onNavigate,
  onCloseMobile,
}: {
  dark: boolean;
  approvalCount: number;
  mobileOpen: boolean;
  onToggleTheme: () => void;
  currentPage?: string;
  onNavigate: (label: string) => void;
  onCloseMobile: () => void;
}) {
  return (
    <Sidebar
      role="department-head"
      page={currentPage}
      dark={dark}
      sidebar={mobileOpen}
      toggleTheme={onToggleTheme}
      setSidebar={(open) => {
        if (!open) onCloseMobile();
      }}
      navigate={(label) => {
        onNavigate(label === 'Personal settings' ? 'Profile' : label);
        onCloseMobile();
      }}
      showDashboard={false}
      showCreateRequisition={false}
      onCreateRequisition={() => onNavigate('Purchase Requests')}
      onNeedHelp={() => {
        onNavigate('Help & Support');
        onCloseMobile();
      }}
      profileRole="Department Head"
      badges={{ Approvals: approvalCount }}
      requestItems={[]}
      items={[
        { label: 'Overview', icon: LuLayoutDashboard },
        { label: 'Approvals', icon: LuCircleCheck },
        { label: 'Purchase Requests', icon: LuClipboardList },
        { label: 'Technical specifications', icon: LuFileText },
        { label: 'Budgets', icon: LuCalendarDays },
        ...(roleProfiles['department-head'].pages.includes('Reports')
          ? [{ label: 'Reports', icon: LuChartColumn }]
          : []),
      ]}
    />
  );
}
