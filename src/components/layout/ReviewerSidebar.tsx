import {
  LuChartColumn,
  LuCircleCheck,
  LuClipboardList,
  LuFilePlus,
  LuFileText,
  LuLayoutDashboard,
  LuListChecks,
} from 'react-icons/lu';
import { Sidebar } from './sidebar/index.ts';
import { ReviewerRolePreview } from '../reviewer/ReviewerRolePreview.tsx';
import { useEffect } from 'react';
export type ReviewerNavPage =
  'overview' | 'approvals' | 'requests' | 'contracts' | 'reports' | 'profile' | 'help';
interface ReviewerSidebarProps {
  activePage: ReviewerNavPage;
  dark: boolean;
  toggleTheme: () => void;
  onNavigate: (page: ReviewerNavPage) => void;
  approvalCount?: number;
  activeRequestItem?: 'create' | 'categorization' | 'my-requests' | 'drafts';
  profileRole?: string;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}
const reviewerItems = [
  { label: 'overview', displayLabel: 'Overview', icon: LuLayoutDashboard },
  { label: 'approvals', displayLabel: 'Approvals', icon: LuCircleCheck },
  { label: 'contracts', displayLabel: 'Contracts', icon: LuFileText },
  { label: 'reports', displayLabel: 'Reports', icon: LuChartColumn },
];
export function ReviewerSidebar(props: ReviewerSidebarProps) {
  const savedCount =
    Number(window.sessionStorage.getItem('greenhill.reviewer.pending-approvals')) || 0;
  useEffect(() => {
    if (props.approvalCount === undefined) return;
    window.sessionStorage.setItem(
      'greenhill.reviewer.pending-approvals',
      String(props.approvalCount),
    );
  }, [props.approvalCount]);
  function open(path: string, view?: string) {
    const url = new URL(window.location.href);
    url.pathname = path;
    url.search = '';
    if (view) url.searchParams.set('view', view);
    window.history.pushState(
      { reviewerView: view ?? path },
      '',
      `${url.pathname}${url.search}`,
    );
    window.dispatchEvent(new PopStateEvent('popstate'));
    props.onCloseMobile?.();
  }
  return (
    <Sidebar
      role="reviewer"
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
      items={reviewerItems}
      requestItems={[
        { label: 'my-requests', displayLabel: 'My requests', icon: LuListChecks },
        { label: 'create', displayLabel: 'Create requisition', icon: LuFilePlus },
        { label: 'categorization', displayLabel: 'Item categorization', icon: LuClipboardList },
        { label: 'drafts', displayLabel: 'Drafts', icon: LuFileText },
      ]}
      navigate={(destination) => {
        if (destination === 'create') open('/reviewer', 'create');
        else if (destination === 'categorization') open('/reviewer/item-categorization');
        else if (destination === 'drafts') open('/reviewer/drafts');
        else if (destination === 'my-requests') open('/reviewer/my-requests');
        else
          props.onNavigate(
            (destination === 'Personal settings'
              ? 'profile'
              : destination) as ReviewerNavPage,
          );
      }}
      profileRole={props.profileRole || 'Reviewer'}
      preview={<ReviewerRolePreview />}
      showCreateRequisition={false}
      onCreateRequisition={() => open('/reviewer', 'create')}
      onNeedHelp={() => props.onNavigate('help')}
    />
  );
}
