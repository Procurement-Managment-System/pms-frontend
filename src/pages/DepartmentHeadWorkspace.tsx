import { useEffect, useState } from 'react';
import { CurrentSessionContext, type CurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { CreateRequestContext } from '../components/layout/CreateRequestButton.tsx';
import { CreateRequisitionPage } from './requisitions/CreateRequisitionPage.tsx';
import { NewPurchaseRequestPage } from './department-head/NewPurchaseRequestPage.tsx';
import { DelegateSpecificationsPage } from './DelegateSpecificationsPage.tsx';
import { DepartmentDashboardPage } from './DepartmentDashboardPage.tsx';
import { DepartmentHeadApprovalsPage } from './DepartmentHeadApprovalsPage.tsx';
import { DepartmentHeadBudgetsPage } from './department-head/DepartmentHeadBudgetsPage.tsx';
import { DepartmentHeadBudgetDetailsPage } from './department-head/DepartmentHeadBudgetDetailsPage.tsx';
import { DepartmentHeadReportsPage } from './department-head/DepartmentHeadReportsPage.tsx';
import { DepartmentHeadRequestDetailsPage } from './department-head/DepartmentHeadRequestDetailsPage.tsx';
import type { BudgetMetric } from '../api/budgets/budgetTypes.ts';
import { DepartmentHeadHelpSupportPage } from './department-head/DepartmentHeadHelpSupportPage.tsx';
import { DepartmentHeadProfilePage } from './department-head/DepartmentHeadProfilePage.tsx';
import { DepartmentHeadNotificationsPage } from './department-head/DepartmentHeadNotificationsPage.tsx';
import type { DepartmentHeadNavPage } from '../components/layout/DepartmentHeadSidebar.tsx';
import { DepartmentHeadFrame } from '../components/layout/DepartmentHeadFrame.tsx';
import { DepartmentHeadNavigationContext, DepartmentHeadTopBarContext } from '../components/layout/departmentHeadNavigation.ts';
import { AccessProvider } from '../access/AccessContext.tsx';
import { roleProfiles } from '../access/roleProfiles.ts';
import { CatalogueSelectionPage } from './CatalogueSelectionPage.tsx';
import DraftsPage from './DraftsPage.tsx';
import { RequestsPage } from './RequestsPage.tsx';
import { ErrorBoundary, PageErrorFallback } from '../app/errors/index.ts';
import { useThemePreference } from '../app/preferences/useThemePreference.ts';
import '../styles/department-head/typography.css';

type WorkspaceView =
  | 'dashboard'
  | 'requests'
  | 'approvals'
  | 'approval-detail'
  | 'create'
  | 'new-request'
  | 'delegated'
  | 'budgets'
  | 'budget-details'
  | 'reports'
  | 'purchase-orders'
  | 'profile'
  | 'notifications'
  | 'help-support'
  | 'item-categorization'
  | 'drafts'
  | 'my-requests';
const budgetMetrics: BudgetMetric[] = ['allocation', 'available', 'commitments', 'utilization'];

function readViewFromUrl(): WorkspaceView {
  const { pathname, search } = window.location;
  const params = new URLSearchParams(search);
  if (pathname === '/budgets') return 'budgets';
  if (pathname.startsWith('/budgets/')) return 'budget-details';
  if (pathname === '/department-head/approvals')
    return params.get('view') === 'approval-detail' ? 'approval-detail' : 'approvals';
  if (pathname === '/department-head/purchase-requests') return 'dashboard';
  if (/^\/department-head\/requests\/\d+$/.test(pathname)) return 'requests';
  if (pathname === '/department-head/technical-specifications') return 'delegated';
  if (pathname === '/department-head/reports') return 'reports';
  if (pathname === '/department-head/help-support') return 'help-support';
  if (pathname === '/department-head/profile') return 'profile';
  if (pathname === '/department-head/notifications') return 'notifications';
  if (pathname === '/department-head/item-categorization') return 'item-categorization';
  if (pathname === '/department-head/drafts') return 'drafts';
  if (pathname === '/department-head/my-requests') return 'my-requests';
  if (pathname === '/department-head/create-request') return 'create';
  if (pathname === '/department-head/new-request') return 'new-request';
  const view = params.get('view');
  if (
    view === 'approvals' ||
    view === 'approval-detail' ||
    view === 'create' ||
    view === 'new-request' ||
    view === 'delegated' ||
    view === 'requests' ||
    view === 'dashboard' ||
    view === 'budgets' ||
    view === 'budget-details' ||
    view === 'reports' ||
    view === 'profile' ||
    view === 'help-support'
  )
    return view;
  return 'dashboard';
}

function readRequestId() {
  if (new URLSearchParams(window.location.search).get('demo') === '1') return null;
  const pathMatch = window.location.pathname.match(/^\/department-head\/requests\/(\d+)$/);
  const value = pathMatch?.[1] ?? new URLSearchParams(window.location.search).get('request');
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function clearLegacyDemoRequestUrl() {
  const url = new URL(window.location.href);
  if (url.searchParams.get('demo') !== '1') return;
  const legacyPath = /^\/department-head\/requests\/\d+$/.test(url.pathname);
  if (legacyPath) {
    url.pathname = '/department-head';
    url.searchParams.delete('view');
  }
  url.searchParams.delete('demo');
  url.searchParams.delete('request');
  window.history.replaceState(
    window.history.state,
    '',
    `${url.pathname}${url.search}${url.hash}`,
  );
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
  url.searchParams.delete('demo');
  url.searchParams.delete('budgetMetric');
  if (options.budgetMetric) url.searchParams.set('budgetMetric', options.budgetMetric);
  return `${url.pathname}${url.search}${url.hash}`;
}

const viewPath: Record<WorkspaceView, string> = {
  dashboard: '/department-head',
  requests: '/department-head',
  approvals: '/department-head/approvals',
  'approval-detail': '/department-head/approvals',
  create: '/department-head/create-request',
  'new-request': '/department-head/new-request',
  delegated: '/department-head/technical-specifications',
  reports: '/department-head/reports',
  'purchase-orders': '/department-head',
  'help-support': '/department-head/help-support',
  profile: '/department-head/profile',
  notifications: '/department-head/notifications',
  'item-categorization': '/department-head/item-categorization',
  drafts: '/department-head/drafts',
  'my-requests': '/department-head/my-requests',
  budgets: '/budgets',
  'budget-details': '/budgets',
};

function DepartmentHeadWorkspaceTool({
  view,
  activeRequestItem,
  dark,
  toggleTheme,
  onNavigate,
  onOtherRequest,
  onEditDraft,
}: {
  view: 'item-categorization' | 'drafts';
  activeRequestItem: 'categorization' | 'drafts';
  dark: boolean;
  toggleTheme: () => void;
  onNavigate: (page: DepartmentHeadNavPage) => void;
  onOtherRequest: () => void;
  onEditDraft: (draftId: number) => void;
}) {
  const draftsWorkspace = view === 'drafts';
  return (
    <DepartmentHeadFrame
      layout={draftsWorkspace ? 'app' : 'page'}
      dark={dark}
      toggleTheme={toggleTheme}
      activePage="requests"
      activeRequestItem={activeRequestItem}
      onNavigate={onNavigate}
      mainClassName={draftsWorkspace ? 'w-full px-4 pt-7 pb-6' : 'purchase-main department-head-requests'}
    >
          {/* Phase 3c-1: a page that crashes shows a message here; the sidebar keeps working. */}
          <ErrorBoundary resetKeys={[view]} fallback={({ reset }) => <PageErrorFallback reset={reset} />}>
          {view === 'drafts' && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-[12px]">My Drafts</h1>
                <p className="text-[9px]">Manage your school administration workspace.</p>
              </div>
            </div>
          )}
          {view === 'item-categorization' ? (
            <CatalogueSelectionPage onOtherRequest={onOtherRequest} onEditDraft={onEditDraft} />
          ) : (
            <DraftsPage onEditDraft={onEditDraft} />
          )}
          </ErrorBoundary>
    </DepartmentHeadFrame>
  );
}

function DepartmentHeadWorkspaceContent() {
  const [view, setView] = useState<WorkspaceView>(readViewFromUrl);
  const { dark, toggleTheme } = useThemePreference();
  const [createRequestOpen, setCreateRequestOpen] = useState(() => ['create', 'new-request'].includes(readViewFromUrl()));
  const [draftToEditId, setDraftToEditId] = useState<number | undefined>(() => {
    const value = Number(new URLSearchParams(window.location.search).get('draft'));
    return value > 0 ? value : undefined;
  });
  const [detailId, setDetailId] = useState<number | null>(readRequestId);
  const [budgetMetric, setBudgetMetric] = useState<BudgetMetric>(readBudgetMetric);
  const [, setMobileNavOpen] = useState(false);

  useEffect(() => {
    clearLegacyDemoRequestUrl();
  }, []);


  useEffect(() => {
    const handleHistoryNavigation = () => {
      clearLegacyDemoRequestUrl();
      const nextView = readViewFromUrl();
      setView(nextView);
      setDetailId(readRequestId());
      setBudgetMetric(readBudgetMetric());
      setCreateRequestOpen(nextView === 'create' || nextView === 'new-request');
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
    setCreateRequestOpen(nextView === 'create' || nextView === 'new-request');
    if (nextView !== 'create') setDraftToEditId(undefined);
  }

  function openRequest(id?: string) {
    const url = new URL(window.location.href);
    url.pathname = viewPath.dashboard;
    url.searchParams.set('view', 'requests');
    if (id) url.searchParams.set('request', id);
    else url.searchParams.delete('request');
    url.searchParams.delete('demo');
    url.searchParams.delete('budgetMetric');
    window.history.pushState(
      { departmentHeadView: 'requests', departmentHeadRequest: Boolean(id) },
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    setView('requests');
    setDetailId(id ? Number(id) : null);
    setCreateRequestOpen(false);
  }

  function openApprovalDetail(requestId: number) {
    const url = new URL(window.location.href);
    url.pathname = viewPath.dashboard;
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
    navigateTo('dashboard');
  }

  function closeCreateRequest() {
    setCreateRequestOpen(false);
    setDraftToEditId(undefined);
    if (view === 'create' || view === 'new-request') navigateTo('dashboard');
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

  function openNewRequest() {
    window.history.pushState({ departmentHeadView: 'new-request' }, '', workspaceUrl(viewPath['new-request']));
    setView('new-request');
    setDetailId(null);
    setDraftToEditId(undefined);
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

  function navigateFromSidebar(page: DepartmentHeadNavPage) {
    if (page === 'overview') navigateTo('dashboard');
    else if (page === 'requests') navigateTo('dashboard');
    else if (page === 'approvals') navigateTo('approvals');
    else if (page === 'budgets') navigateTo('budgets');
    else if (page === 'reports') navigateTo('reports');
    else if (page === 'purchase-orders') navigateTo('purchase-orders');
    else if (page === 'profile') navigateTo('profile');
    else if (page === 'help') navigateTo('help-support');
  }

  const topBarActions = {
    openPage: (page: string) => {
      if (page === 'Dashboard') navigateTo('dashboard');
      else if (page === 'Item Categorization') navigateTo('item-categorization');
      else if (page === 'Purchase Requests' || page === 'Requests') navigateTo('approvals');
      else if (page === 'Create Purchase Request' || page === 'Create Requisition') openCreateRequest();
      else if (page === 'Technical specifications') navigateTo('delegated');
      else if (page === 'Reports') navigateTo('reports');
      else if (page === 'Notifications') navigateTo('notifications');
      else if (page === 'Personal settings') navigateTo('profile');
      else if (page === 'My Drafts') navigateTo('drafts');
      else navigateTo('dashboard');
    },
    openRequest: (id: number) => openRequest(String(id)),
    openApprovalRequest: openApprovalDetail,
    checkoutCart: () => openCreateRequest(),
  };

  return (
    <AccessProvider value={{ profile: roleProfiles['department-head'], isDevelopmentPreview: false }}>
    <DepartmentHeadTopBarContext.Provider value={topBarActions}>
    <DepartmentHeadNavigationContext.Provider value={navigateFromSidebar}>
    <CreateRequestContext.Provider value={() => openCreateRequest()}>
      {/* Phase 3c-1: each Department Head page draws its own sidebar, so a crash is caught here. */}
      <ErrorBoundary
        resetKeys={[view, detailId]}
        fallback={({ reset }) => (
          <div className={`department-head-screen ${dark ? 'theme-dark dark' : 'theme-light'} min-h-screen bg-surface`}>
            <PageErrorFallback reset={reset} onGoHome={() => { reset(); navigateTo('dashboard'); }} />
          </div>
        )}
      >
      {createRequestOpen && view === 'new-request' ? (
        <NewPurchaseRequestPage
          dark={dark}
          toggleTheme={toggleTheme}
          onCancel={closeCreateRequest}
          onSubmitted={(requestId) => {
            closeCreateRequest();
            openRequest(String(requestId));
          }}
          onViewRequest={(requestId) => openRequest(String(requestId))}
          onNavigate={navigateFromSidebar}
        />
      ) : createRequestOpen ? (
        <CreateRequisitionPage
          key={draftToEditId ?? 'department-head-new-requisition'}
          dark={dark}
          draftId={draftToEditId}
          departmentHeadLayout
          toggleTheme={toggleTheme}
          onCancel={closeCreateRequest}
          onDepartmentNavigate={navigateFromSidebar}
          onSubmitted={(requestId) => {
            closeCreateRequest();
            if (requestId) openRequest(String(requestId));
          }}
        />
      ) : view === 'approvals' ? (
        <DepartmentHeadApprovalsPage
          dark={dark}
          toggleTheme={toggleTheme}
          onReviewRequest={openApprovalDetail}
        />
      ) : view === 'approval-detail' &&
        Number(new URLSearchParams(window.location.search).get('request')) > 0 ? (
        <DepartmentHeadRequestDetailsPage
          key={`approval-request-${Number(new URLSearchParams(window.location.search).get('request'))}`}
          id={Number(new URLSearchParams(window.location.search).get('request'))}
          dark={dark}
          onBack={() => navigateTo('approvals')}
          onEditReturned={(id) => openCreateRequest(id)}
          onNewRequest={() => openCreateRequest()}
          toggleTheme={toggleTheme}
          canReview
          canReturn
          activeNavPage="approvals"
          backLabel="Approvals"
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
            else navigateTo('dashboard');
          }}
        />
      ) : view === 'item-categorization' || view === 'drafts' ? (
        <DepartmentHeadWorkspaceTool
          view={view}
          activeRequestItem={view === 'drafts' ? 'drafts' : 'categorization'}
          dark={dark}
          toggleTheme={toggleTheme}
          onNavigate={navigateFromSidebar}
          onOtherRequest={() => openCreateRequest()}
          onEditDraft={openCreateRequest}
        />
      ) : view === 'my-requests' ? (
        <DepartmentHeadFrame
          dark={dark}
          toggleTheme={toggleTheme}
          activePage="requests"
          activeRequestItem="my-requests"
          className="dh-my-requests-page"
          mainClassName="purchase-main department-head-requests"
        >
          <ErrorBoundary resetKeys={[view]} fallback={({ reset }) => <PageErrorFallback reset={reset} />}>
            <RequestsPage requestTitle="My Requests" onViewRequest={(id) => openRequest(String(id))} />
          </ErrorBoundary>
        </DepartmentHeadFrame>
      ) : view === 'reports' ? (
        <DepartmentHeadReportsPage dark={dark} toggleTheme={toggleTheme} />
      ) : view === 'profile' ? (
        <DepartmentHeadProfilePage dark={dark} toggleTheme={toggleTheme} />
      ) : view === 'notifications' ? (
        <DepartmentHeadNotificationsPage
          dark={dark}
          toggleTheme={toggleTheme}
          onOpenRequest={(id) => openRequest(String(id))}
        />
      ) : view === 'help-support' ? (
        <DepartmentHeadHelpSupportPage dark={dark} toggleTheme={toggleTheme} />
      ) : view === 'dashboard' ? (
        <DepartmentDashboardPage
          dark={dark}
          toggleTheme={toggleTheme}
          onOpenRequests={() => navigateTo('approvals')}
          onNewRequest={openNewRequest}
          onOpenApprovals={() => navigateTo('approvals')}
          onOpenRequest={(id) => openRequest(String(id))}
        />
      ) : view === 'budgets' ? (
        <DepartmentHeadBudgetsPage
          dark={dark}
          toggleTheme={toggleTheme}
          onBack={() => navigateTo('dashboard')}
          onOpenDetails={openBudgetDetails}
        />
      ) : view === 'budget-details' ? (
        <DepartmentHeadBudgetDetailsPage
          metric={budgetMetric}
          dark={dark}
          toggleTheme={toggleTheme}
          onBack={() => navigateTo('budgets')}
        />
      ) : detailId ? (
        <DepartmentHeadRequestDetailsPage
          key={`purchase-request-${detailId}`}
          id={detailId}
          dark={dark}
          canReview={false}
          canReturn={false}
          activeNavPage="requests"
          activeRequestItem="my-requests"
          backLabel="My requests"
          onBack={closeRequestDetails}
          onEditReturned={(id) => openCreateRequest(id)}
          onNewRequest={() => openCreateRequest()}
          toggleTheme={toggleTheme}
        />
      ) : (
        <DepartmentDashboardPage
          dark={dark}
          toggleTheme={toggleTheme}
          onOpenRequests={() => navigateTo('approvals')}
          onNewRequest={openNewRequest}
          onOpenApprovals={() => navigateTo('approvals')}
          onOpenRequest={(id) => openRequest(String(id))}
        />
      )}
      </ErrorBoundary>
    </CreateRequestContext.Provider>
    </DepartmentHeadNavigationContext.Provider>
    </DepartmentHeadTopBarContext.Provider>
    </AccessProvider>
  );
}

/** Share the app-verified browser session with department head pages. */
export function DepartmentHeadWorkspace({ sessionUser = null }: { sessionUser?: CurrentSessionUser | null }) {
  return (
    <CurrentSessionContext.Provider value={sessionUser}>
      <DepartmentHeadWorkspaceContent />
    </CurrentSessionContext.Provider>
  );
}
