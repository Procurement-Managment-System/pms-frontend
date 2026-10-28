import { useEffect, useState } from 'react';
import { CreateRequisitionPage } from './requisitions/CreateRequisitionPage.tsx';
import { DelegateSpecificationsPage } from './DelegateSpecificationsPage.tsx';
import { DepartmentHeadPurchaseRequestsPage } from './DepartmentHeadPurchaseRequestsPage.tsx';
import { DepartmentDashboardPage } from './DepartmentDashboardPage.tsx';
import { DepartmentHeadRolePreview } from '../components/department-head/DepartmentHeadRolePreview.tsx';
import { DepartmentHeadApprovalsPage } from './DepartmentHeadApprovalsPage.tsx';
import RequestDetailsPage from './RequestDetailsPage.tsx';
import { DepartmentHeadBudgetsPage } from './department-head/DepartmentHeadBudgetsPage.tsx';
import { DepartmentHeadBudgetDetailsPage } from './department-head/DepartmentHeadBudgetDetailsPage.tsx';
import { DepartmentHeadReportsPage } from './department-head/DepartmentHeadReportsPage.tsx';
import type { BudgetMetric } from '../api/budgets/budgetTypes.ts';
import { DepartmentHeadPurchaseOrdersPage } from './department-head/DepartmentHeadPurchaseOrdersPage.tsx';
import { DepartmentHeadHelpSupportPage } from './department-head/DepartmentHeadHelpSupportPage.tsx';
import { DepartmentHeadProfilePage } from './department-head/DepartmentHeadProfilePage.tsx';
import { DepartmentHeadHeader } from '../components/layout/DepartmentHeadHeader.tsx';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../components/layout/DepartmentHeadSidebar.tsx';

type WorkspaceView =
  | 'dashboard'
  | 'requests'
  | 'approvals'
  | 'approval-detail'
  | 'create'
  | 'delegated'
  | 'budgets'
  | 'budget-details'
  | 'reports'
  | 'purchase-orders'
  | 'profile'
  | 'help-support';
const budgetMetrics: BudgetMetric[] = ['allocation', 'available', 'commitments', 'utilization'];

function readViewFromUrl(): WorkspaceView {
  const { pathname, search } = window.location;
  const params = new URLSearchParams(search);
  if (pathname === '/budgets') return 'budgets';
  if (pathname.startsWith('/budgets/')) return 'budget-details';
  if (pathname === '/department-head/approvals')
    return params.get('view') === 'approval-detail' ? 'approval-detail' : 'approvals';
  if (
    pathname === '/department-head/purchase-requests' ||
    /^\/department-head\/requests(?:\/\d+)?$/.test(pathname)
  )
    return 'requests';
  if (pathname === '/department-head/technical-specifications') return 'delegated';
  if (pathname === '/department-head/reports') return 'reports';
  if (pathname === '/department-head/purchase-orders') return 'purchase-orders';
  if (pathname === '/department-head/help-support') return 'help-support';
  if (pathname === '/department-head/profile') return 'profile';
  if (pathname === '/department-head/create-request') return 'create';
  const view = params.get('view');
  if (
    view === 'approvals' ||
    view === 'approval-detail' ||
    view === 'create' ||
    view === 'delegated' ||
    view === 'requests' ||
    view === 'dashboard' ||
    view === 'budgets' ||
    view === 'budget-details' ||
    view === 'reports' ||
    view === 'purchase-orders' ||
    view === 'profile' ||
    view === 'help-support'
  )
    return view;
  return 'dashboard';
}

function readRequestId() {
  const pathMatch = window.location.pathname.match(/^\/department-head\/requests\/(\d+)$/);
  const value = pathMatch?.[1] ?? new URLSearchParams(window.location.search).get('request');
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function readBudgetMetric(): BudgetMetric {
  const pathMatch = window.location.pathname.match(/^\/budgets\/([^/]+)$/);
  const value = pathMatch?.[1] ?? new URLSearchParams(window.location.search).get('budgetMetric');
  return budgetMetrics.includes(value as BudgetMetric) ? (value as BudgetMetric) : 'allocation';
}

function workspaceUrl(pathname: string, options: { budgetMetric?: BudgetMetric } = {}) {
  const url = new URL(window.location.href);
  url.pathname = pathname;
  url.searchParams.delete('view');
  url.searchParams.delete('request');
  url.searchParams.delete('budgetMetric');
  if (options.budgetMetric) url.searchParams.set('budgetMetric', options.budgetMetric);
  return `${url.pathname}${url.search}${url.hash}`;
}

const viewPath: Record<WorkspaceView, string> = {
  dashboard: '/department-head',
  requests: '/department-head/purchase-requests',
  approvals: '/department-head/approvals',
  'approval-detail': '/department-head/approvals',
  create: '/department-head/create-request',
  delegated: '/department-head/technical-specifications',
  reports: '/department-head/reports',
  'purchase-orders': '/department-head/purchase-orders',
  'help-support': '/department-head/help-support',
  profile: '/department-head/profile',
  budgets: '/budgets',
  'budget-details': '/budgets',
};
const sidebarView: Record<DepartmentHeadNavPage, WorkspaceView> = {
  overview: 'dashboard',
  approvals: 'approvals',
  requests: 'requests',
  'purchase-orders': 'purchase-orders',
  budgets: 'budgets',
  reports: 'reports',
  profile: 'profile',
  help: 'help-support',
};

export function DepartmentHeadWorkspace() {
  const [view, setView] = useState<WorkspaceView>(readViewFromUrl);
  const [dark, setDark] = useState(
    () => window.localStorage.getItem('greenhill.pms.theme') === 'dark',
  );
  const [createRequestOpen, setCreateRequestOpen] = useState(() => readViewFromUrl() === 'create');
  const [draftToEditId, setDraftToEditId] = useState<number | undefined>(() => {
    const value = Number(new URLSearchParams(window.location.search).get('draft'));
    return value > 0 ? value : undefined;
  });
  const [requestsVersion, setRequestsVersion] = useState(0);
  const [detailId, setDetailId] = useState<number | null>(readRequestId);
  const [budgetMetric, setBudgetMetric] = useState<BudgetMetric>(readBudgetMetric);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    window.localStorage.setItem('greenhill.pms.theme', dark ? 'dark' : 'light');
  }, [dark]);

  const toggleTheme = () => setDark((current) => !current);

  useEffect(() => {
    const handleHistoryNavigation = () => {
      const nextView = readViewFromUrl();
      setView(nextView);
      setDetailId(readRequestId());
      setBudgetMetric(readBudgetMetric());
      setCreateRequestOpen(nextView === 'create');
      const draftId = Number(new URLSearchParams(window.location.search).get('draft'));
      setDraftToEditId(draftId > 0 ? draftId : undefined);
    };
    window.addEventListener('popstate', handleHistoryNavigation);
    return () => window.removeEventListener('popstate', handleHistoryNavigation);
  }, []);

  function navigateTo(nextView: WorkspaceView) {
    const path = viewPath[nextView];
    window.history.pushState({ departmentHeadView: nextView }, '', workspaceUrl(path));
    setView(nextView);
    setMobileNavOpen(false);
    setDetailId(null);
    setCreateRequestOpen(nextView === 'create');
    if (nextView !== 'create') setDraftToEditId(undefined);
  }

  function openRequest(id?: string) {
    const path = id ? `/department-head/requests/${encodeURIComponent(id)}` : viewPath.requests;
    window.history.pushState(
      { departmentHeadView: 'requests', departmentHeadRequest: Boolean(id) },
      '',
      workspaceUrl(path),
    );
    setView('requests');
    setDetailId(id ? Number(id) : null);
    setCreateRequestOpen(false);
  }

  function openApprovalDetail(requestId: number) {
    const url = new URL(window.location.href);
    url.pathname = viewPath.approvals;
    url.searchParams.delete('budgetMetric');
    url.searchParams.set('view', 'approval-detail');
    url.searchParams.set('request', String(requestId));
    window.history.pushState(
      { departmentHeadView: 'approval-detail', departmentHeadRequest: true },
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    setView('approval-detail');
    setDetailId(null);
    setCreateRequestOpen(false);
  }

  function closeRequestDetails() {
    if (window.history.state?.departmentHeadRequest) {
      window.history.back();
      return;
    }
    navigateTo('requests');
  }

  function closeCreateRequest() {
    setCreateRequestOpen(false);
    setDraftToEditId(undefined);
    if (view === 'create') navigateTo('requests');
  }

  function openCreateRequest(draftId?: number) {
    const url = new URL(workspaceUrl(viewPath.create), window.location.origin);
    if (draftId) url.searchParams.set('draft', String(draftId));
    window.history.pushState({ departmentHeadView: 'create' }, '', `${url.pathname}${url.search}`);
    setView('create');
    setDetailId(null);
    setDraftToEditId(draftId);
    setCreateRequestOpen(true);
  }

  function openBudgetDetails(metric: BudgetMetric) {
    window.history.pushState(
      { departmentHeadView: 'budget-details' },
      '',
      workspaceUrl(`/budgets/${metric}`),
    );
    setBudgetMetric(metric);
    setView('budget-details');
  }

  return (
    <>
      {createRequestOpen ? (
        <CreateRequisitionPage
          key={draftToEditId ?? 'department-head-new-requisition'}
          dark={dark}
          draftId={draftToEditId}
          departmentHeadLayout
          toggleTheme={toggleTheme}
          onCancel={closeCreateRequest}
          onDepartmentNavigate={(page) => {
            if (page === 'overview') navigateTo('dashboard');
            else if (page === 'approvals') navigateTo('approvals');
            else if (page === 'budgets') navigateTo('budgets');
            else if (page === 'reports') navigateTo('reports');
            else if (page === 'requests') navigateTo('requests');
            else if (page === 'purchase-orders') navigateTo('purchase-orders');
            else if (page === 'profile') navigateTo('profile');
            else if (page === 'help') navigateTo('help-support');
          }}
          onSubmitted={(requestId) => {
            closeCreateRequest();
            setRequestsVersion((version) => version + 1);
            if (requestId) openRequest(String(requestId));
          }}
          onDraftSaved={() => setRequestsVersion((version) => version + 1)}
        />
      ) : view === 'approvals' ? (
        <DepartmentHeadApprovalsPage
          dark={dark}
          toggleTheme={toggleTheme}
          onOpenRequests={() => navigateTo('requests')}
          onOpenDashboard={() => navigateTo('dashboard')}
          onOpenPurchaseOrders={() => navigateTo('purchase-orders')}
          onOpenBudgets={() => navigateTo('budgets')}
          onOpenReports={() => navigateTo('reports')}
          onOpenHelp={() => navigateTo('help-support')}
          onOpenProfile={() => navigateTo('profile')}
          onReviewRequest={openApprovalDetail}
        />
      ) : view === 'approval-detail' &&
        Number(new URLSearchParams(window.location.search).get('request')) > 0 ? (
        <RequestDetailsPage
          requestId={new URLSearchParams(window.location.search).get('request') || ''}
          onBack={() => navigateTo('approvals')}
          onEditReturned={(id) => openRequest(String(id))}
          canReview
          canReturn
          headerAddon={<DepartmentHeadRolePreview />}
        />
      ) : view === 'delegated' ? (
        <DelegateSpecificationsPage
          dark={dark}
          toggleTheme={toggleTheme}
          onNavigate={(page) => {
            if (page === 'Profile') navigateTo('profile');
            else if (page === 'Help & Support') navigateTo('help-support');
            else if (page === 'Reports') navigateTo('reports');
            else if (page === 'Approvals') navigateTo('approvals');
            else if (page === 'Purchase Orders') navigateTo('purchase-orders');
            else if (page === 'Budgets') navigateTo('budgets');
            else if (page === 'Dashboard') navigateTo('dashboard');
            else navigateTo('requests');
          }}
        />
      ) : view === 'reports' ? (
        <DepartmentHeadReportsPage dark={dark} toggleTheme={toggleTheme} onNavigate={navigateTo} />
      ) : view === 'profile' ? (
        <DepartmentHeadProfilePage
          dark={dark}
          toggleTheme={toggleTheme}
          onNavigate={(page) => {
            if (page === 'overview') navigateTo('dashboard');
            else if (page === 'help') navigateTo('help-support');
            else navigateTo(page === 'profile' ? 'profile' : page);
          }}
        />
      ) : view === 'help-support' ? (
        <DepartmentHeadHelpSupportPage
          dark={dark}
          toggleTheme={toggleTheme}
          onNavigate={(page) => {
            if (page === 'overview') navigateTo('dashboard');
            else if (page === 'help') navigateTo('help-support');
            else navigateTo(page === 'profile' ? 'profile' : page);
          }}
        />
      ) : view === 'purchase-orders' ? (
        <DepartmentHeadPurchaseOrdersPage
          dark={dark}
          toggleTheme={toggleTheme}
          onNavigate={(page) => {
            if (page === 'overview') navigateTo('dashboard');
            else if (page === 'approvals') navigateTo('approvals');
            else if (page === 'requests') navigateTo('requests');
            else if (page === 'budgets') navigateTo('budgets');
            else if (page === 'reports') navigateTo('reports');
            else if (page === 'help') navigateTo('help-support');
            else if (page === 'profile') navigateTo('profile');
          }}
        />
      ) : view === 'dashboard' ? (
        <DepartmentDashboardPage
          dark={dark}
          toggleTheme={toggleTheme}
          onOpenRequests={() => navigateTo('requests')}
          onOpenApprovals={() => navigateTo('approvals')}
          onOpenReports={() => navigateTo('reports')}
          onOpenPurchaseOrders={() => navigateTo('purchase-orders')}
          onOpenBudgets={() => navigateTo('budgets')}
          onOpenHelp={() => navigateTo('help-support')}
          onOpenProfile={() => navigateTo('profile')}
          onOpenRequest={(id) => openRequest(String(id))}
        />
      ) : view === 'budgets' ? (
        <DepartmentHeadBudgetsPage
          dark={dark}
          toggleTheme={toggleTheme}
          onBack={() => navigateTo('requests')}
          onOpenRequests={() => navigateTo('requests')}
          onOpenRequest={(id) => openRequest(String(id))}
          onOpenDetails={openBudgetDetails}
          onOpenDashboard={() => navigateTo('dashboard')}
          onOpenBudgets={() => navigateTo('budgets')}
          onOpenReports={() => navigateTo('reports')}
          onOpenPurchaseOrders={() => navigateTo('purchase-orders')}
          onOpenApprovals={() => navigateTo('approvals')}
          onOpenHelp={() => navigateTo('help-support')}
          onOpenProfile={() => navigateTo('profile')}
        />
      ) : view === 'budget-details' ? (
        <DepartmentHeadBudgetDetailsPage
          metric={budgetMetric}
          dark={dark}
          toggleTheme={toggleTheme}
          onBack={() => navigateTo('budgets')}
          onOpenRequest={(id) => openRequest(String(id))}
          onOpenRequests={() => navigateTo('requests')}
          onOpenDashboard={() => navigateTo('dashboard')}
          onOpenReports={() => navigateTo('reports')}
          onOpenPurchaseOrders={() => navigateTo('purchase-orders')}
          onOpenApprovals={() => navigateTo('approvals')}
          onOpenHelp={() => navigateTo('help-support')}
          onOpenProfile={() => navigateTo('profile')}
        />
      ) : detailId ? (
        <div className={`department-head-screen ${dark ? 'theme-dark dark' : 'theme-light'} grid h-screen min-h-0 w-full grid-cols-[162px_minmax(0,1fr)] overflow-hidden bg-surface font-sans text-content max-[760px]:grid-cols-1`}>
          <DepartmentHeadSidebar
            activePage="requests"
            dark={dark}
            mobileOpen={mobileNavOpen}
            onCloseMobile={() => setMobileNavOpen(false)}
            toggleTheme={toggleTheme}
            onNavigate={(page) => navigateTo(sidebarView[page])}
          />
          <div className="grid min-h-0 min-w-0 grid-rows-[56px_minmax(0,1fr)] overflow-hidden">
            <DepartmentHeadHeader
              onOpenMenu={() => setMobileNavOpen((open) => !open)}
              onOpenProfile={() => navigateTo('profile')}
            />
            <main className="min-h-0 min-w-0 overflow-auto bg-surface p-4 text-content max-[520px]:p-3">
              <RequestDetailsPage
                requestId={String(detailId)}
                onBack={closeRequestDetails}
                onEditReturned={(id) => openCreateRequest(id)}
                withoutAuth
              />
            </main>
          </div>
        </div>
      ) : (
        <DepartmentHeadPurchaseRequestsPage
          dark={dark}
          toggleTheme={toggleTheme}
          reloadToken={requestsVersion}
          onOpenRequests={() => navigateTo('requests')}
          onCreateRequest={() => openCreateRequest()}
          onViewRequest={(id) => openRequest(String(id))}
          onEditDraft={(draftId) => openCreateRequest(draftId)}
          onOpenDashboard={() => navigateTo('dashboard')}
          onOpenApprovals={() => navigateTo('approvals')}
          onOpenBudgets={() => navigateTo('budgets')}
          onOpenReports={() => navigateTo('reports')}
          onOpenPurchaseOrders={() => navigateTo('purchase-orders')}
          onOpenHelp={() => navigateTo('help-support')}
          onOpenProfile={() => navigateTo('profile')}
        />
      )}
    </>
  );
}
