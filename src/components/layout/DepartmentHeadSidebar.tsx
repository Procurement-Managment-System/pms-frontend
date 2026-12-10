import {
  LuCalendarDays,
  LuChartColumn,
  LuCircleCheck,
  LuClipboardList,
  LuFilePlus,
  LuFileText,
  LuLayoutDashboard,
  LuListChecks,
} from 'react-icons/lu';
import { Sidebar } from './sidebar/index.ts';
import { DepartmentHeadRolePreview } from '../department-head/DepartmentHeadRolePreview.tsx';
import { useEffect } from 'react';
export type DepartmentHeadNavPage =
  'overview' | 'approvals' | 'requests' | 'budgets' | 'contracts' | 'reports' | 'profile' | 'help';
interface DepartmentHeadSidebarProps {
  activePage: DepartmentHeadNavPage;
  dark: boolean;
  toggleTheme: () => void;
  onNavigate: (page: DepartmentHeadNavPage) => void;
  approvalCount?: number;
  activeRequestItem?: 'create' | 'categorization' | 'my-requests' | 'drafts';
  profileRole?: string;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}
const items = [
  { label: 'overview', displayLabel: 'Overview', icon: LuLayoutDashboard },
  { label: 'approvals', displayLabel: 'Approvals', icon: LuCircleCheck },
  { label: 'budgets', displayLabel: 'Budgets', icon: LuCalendarDays },
  { label: 'contracts', displayLabel: 'Contracts', icon: LuFileText },
  { label: 'reports', displayLabel: 'Reports', icon: LuChartColumn },
];
export function DepartmentHeadSidebar(props: DepartmentHeadSidebarProps) {
  const reviewer = props.profileRole === 'Reviewer';
  const savedCount =
    Number(window.sessionStorage.getItem('greenhill.department-head.pending-approvals')) || 0;
  useEffect(() => {
    if (props.approvalCount === undefined) return;
    window.sessionStorage.setItem(
      'greenhill.department-head.pending-approvals',
      String(props.approvalCount),
    );
  }, [props.approvalCount]);
  function open(path: string, view?: string) {
    const url = new URL(window.location.href);
    url.pathname = path;
    url.search = '';
    if (view) url.searchParams.set('view', view);
    window.history.pushState(
      { departmentHeadView: view ?? path },
      '',
      `${url.pathname}${url.search}`,
    );
    window.dispatchEvent(new PopStateEvent('popstate'));
    props.onCloseMobile?.();
  }
  return (
    <Sidebar
      role="department-head"
      look="operations"
      page={
        props.activePage === 'requests' ? props.activeRequestItem || 'requests' : props.activePage
      }
      badges={{ approvals: props.approvalCount ?? savedCount }}
      dark={props.dark}
      toggleTheme={props.toggleTheme}
      sidebar={props.mobileOpen || false}
      setSidebar={(value) => {
        if (!value) props.onCloseMobile?.();
      }}
      items={reviewer ? items.filter((item) => item.label === 'overview' || item.label === 'approvals') : items}
      requestItems={reviewer ? [] : [
        { label: 'my-requests', displayLabel: 'My requests', icon: LuListChecks },
        { label: 'create', displayLabel: 'Create requisition', icon: LuFilePlus },
        { label: 'categorization', displayLabel: 'Item categorization', icon: LuClipboardList },
        { label: 'drafts', displayLabel: 'Drafts', icon: LuFileText },
      ]}
      navigate={(destination) => {
        if (destination === 'create') open('/department-head', 'create');
        else if (destination === 'categorization') open('/department-head/item-categorization');
        else if (destination === 'drafts') open('/department-head/drafts');
        else if (destination === 'my-requests') open('/department-head/my-requests');
        else
          props.onNavigate(
            (destination === 'Personal settings'
              ? 'profile'
              : destination) as DepartmentHeadNavPage,
          );
      }}
      profileRole={props.profileRole || 'Reviewer'}
      preview={<DepartmentHeadRolePreview />}
      showCreateRequisition={false}
      onCreateRequisition={() => open('/department-head', 'create')}
      onNeedHelp={() => props.onNavigate('help')}
    />
  );
}
