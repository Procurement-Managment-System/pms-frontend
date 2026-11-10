import { useEffect, useState } from 'react';
import { request } from '../api/client.ts';
import { CurrentSessionContext, type CurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { setPreviewUserId } from '../access/previewIdentity.ts';
import { CreateRequestContext } from '../components/layout/CreateRequestButton.tsx';
import { CreateRequisitionPage } from './requisitions/CreateRequisitionPage.tsx';
import { DelegateSpecificationsPage } from './DelegateSpecificationsPage.tsx';
import { DepartmentHeadPurchaseRequestsPage } from './DepartmentHeadPurchaseRequestsPage.tsx';
import { DepartmentDashboardPage } from './DepartmentDashboardPage.tsx';
import { DepartmentHeadApprovalsPage } from './DepartmentHeadApprovalsPage.tsx';
import { DepartmentHeadBudgetsPage } from './department-head/DepartmentHeadBudgetsPage.tsx';
import { DepartmentHeadBudgetDetailsPage } from './department-head/DepartmentHeadBudgetDetailsPage.tsx';
import { DepartmentHeadReportsPage } from './department-head/DepartmentHeadReportsPage.tsx';
import { DepartmentHeadRequestDetailsPage } from './department-head/DepartmentHeadRequestDetailsPage.tsx';
import type { BudgetMetric } from '../api/budgets/budgetTypes.ts';
import { DepartmentHeadPurchaseOrdersPage } from './department-head/DepartmentHeadPurchaseOrdersPage.tsx';
import { DepartmentHeadHelpSupportPage } from './department-head/DepartmentHeadHelpSupportPage.tsx';
import { DepartmentHeadProfilePage } from './department-head/DepartmentHeadProfilePage.tsx';
import { DepartmentHeadNotificationsPage } from './department-head/DepartmentHeadNotificationsPage.tsx';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../components/layout/DepartmentHeadSidebar.tsx';
import { DepartmentHeadHeader } from '../components/department-head/DepartmentHeadHeader.tsx';
import { CatalogueSelectionPage } from './CatalogueSelectionPage.tsx';
import DraftsPage from './DraftsPage.tsx';
import '../styles/department-head/typography.css';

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
  | 'notifications'
  | 'help-support'
  | 'item-categorization'
  | 'drafts';
const budgetMetrics: BudgetMetric[] = ['allocation', 'available', 'commitments', 'utilization'];
const THEME_STORAGE_KEY = 'greenhill.pms.theme';
const LIGHT_DEFAULT_MIGRATION_KEY = 'greenhill.pms.theme-default-light-v1';

function readInitialTheme() {
  // Migrate old installations to light mode only when no preference was saved.
  if (window.localStorage.getItem(LIGHT_DEFAULT_MIGRATION_KEY) !== 'done') {
    if (window.localStorage.getItem(THEME_STORAGE_KEY) === null)
      window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    window.localStorage.setItem(LIGHT_DEFAULT_MIGRATION_KEY, 'done');
  }
  return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
}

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
  if (pathname === '/department-head/notifications') return 'notifications';
  if (pathname === '/department-head/item-categorization') return 'item-categorization';
  if (pathname === '/department-head/drafts') return 'drafts';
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
    url.pathname = '/department-head/purchase-requests';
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
  requests: '/department-head/purchase-requests',
  approvals: '/department-head/approvals',
  'approval-detail': '/department-head/approvals',
  create: '/department-head/create-request',
  delegated: '/department-head/technical-specifications',
  reports: '/department-head/reports',
  'purchase-orders': '/department-head/purchase-orders',
  'help-support': '/department-head/help-support',
  profile: '/department-head/profile',
  notifications: '/department-head/notifications',
  'item-categorization': '/department-head/item-categorization',
  drafts: '/department-head/drafts',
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
  const [mobileOpen, setMobileOpen] = useState(false);
  const draftsWorkspace = view === 'drafts';
  return (
    <div className={draftsWorkspace
      ? `app app-shell operations-shell grid grid-cols-1 sm:grid-cols-[max-content_minmax(0,1fr)] ${dark ? 'dark' : 'light'}`
      : `purchase-screen department-head-screen ${dark ? 'theme-dark' : 'theme-light'}`}>
      <DepartmentHeadSidebar
        activePage="requests"
        activeRequestItem={activeRequestItem}
        dark={dark}
        toggleTheme={toggleTheme}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onNavigate={onNavigate}
      />
      <div className="purchase-content">
        <DepartmentHeadHeader onOpenMenu={() => setMobileOpen((open) => !open)} />
        <main className={draftsWorkspace ? 'w-full px-4 pt-7 pb-6' : 'purchase-main department-head-requests'}>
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
        </main>
      </div>
    </div>
  );
}

function DepartmentHeadWorkspaceContent() {
  const [view, setView] = useState<WorkspaceView>(readViewFromUrl);
  const [dark, setDark] = useState(readInitialTheme);
  const [createRequestOpen, setCreateRequestOpen] = useState(() => readViewFromUrl() === 'create');
  const [draftToEditId, setDraftToEditId] = useState<number | undefined>(() => {
    const value = Number(new URLSearchParams(window.location.search).get('draft'));
    return value > 0 ? value : undefined;
  });
  const [requestsVersion, setRequestsVersion] = useState(0);
  const [detailId, setDetailId] = useState<number | null>(readRequestId);
  const [budgetMetric, setBudgetMetric] = useState<BudgetMetric>(readBudgetMetric);
  const [, setMobileNavOpen] = useState(false);

  useEffect(() => {
    window.localStorage.setItem(THEME_STORAGE_KEY, dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    clearLegacyDemoRequestUrl();
  }, []);

  const toggleTheme = () => setDark((current) => !current);

  useEffect(() => {
    const handleHistoryNavigation = () => {
      clearLegacyDemoRequestUrl();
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

  function navigateFromSidebar(page: DepartmentHeadNavPage) {
    if (page === 'overview') navigateTo('dashboard');
    else if (page === 'requests') navigateTo('requests');
    else if (page === 'approvals') navigateTo('approvals');
    else if (page === 'budgets') navigateTo('budgets');
    else if (page === 'reports') navigateTo('reports');
    else if (page === 'purchase-orders') navigateTo('purchase-orders');
    else if (page === 'profile') navigateTo('profile');
    else if (page === 'help') navigateTo('help-support');
  }

  return (
    <CreateRequestContext.Provider value={() => openCreateRequest()}>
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
        <DepartmentHeadRequestDetailsPage
          key={`approval-request-${Number(new URLSearchParams(window.location.search).get('request'))}`}
          id={Number(new URLSearchParams(window.location.search).get('request'))}
          dark={dark}
          onBack={() => navigateTo('approvals')}
          onEditReturned={(id) => openCreateRequest(id)}
          onNavigate={(page) =>
            navigateTo(
              page === 'overview'
                ? 'dashboard'
                : page === 'approvals'
                  ? 'approvals'
                  : page === 'budgets'
                    ? 'budgets'
                    : page === 'reports'
                      ? 'reports'
                      : page === 'profile'
                        ? 'profile'
                        : 'requests',
            )
          }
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
            else navigateTo('requests');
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
      ) : view === 'notifications' ? (
        <DepartmentHeadNotificationsPage
          dark={dark}
          toggleTheme={toggleTheme}
          onNavigate={(page) => {
            if (page === 'overview') navigateTo('dashboard');
            else if (page === 'approvals') navigateTo('approvals');
            else if (page === 'requests') navigateTo('requests');
            else if (page === 'budgets') navigateTo('budgets');
            else if (page === 'reports') navigateTo('reports');
            else if (page === 'purchase-orders') navigateTo('purchase-orders');
            else if (page === 'profile') navigateTo('profile');
            else navigateTo('help-support');
          }}
          onOpenRequest={(id) => openRequest(String(id))}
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
          onOpenBudgets={() => navigateTo('budgets')}
          onOpenReports={() => navigateTo('reports')}
          onOpenPurchaseOrders={() => navigateTo('purchase-orders')}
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
          onOpenApprovals={() => navigateTo('approvals')}
          onOpenBudgets={() => navigateTo('budgets')}
          onOpenReports={() => navigateTo('reports')}
          onOpenPurchaseOrders={() => navigateTo('purchase-orders')}
          onOpenHelp={() => navigateTo('help-support')}
          onOpenProfile={() => navigateTo('profile')}
        />
      ) : view === 'budget-details' ? (
        <DepartmentHeadBudgetDetailsPage
          metric={budgetMetric}
          dark={dark}
          toggleTheme={toggleTheme}
          onBack={() => navigateTo('budgets')}
          onOpenRequests={() => navigateTo('requests')}
          onOpenDashboard={() => navigateTo('dashboard')}
          onOpenApprovals={() => navigateTo('approvals')}
          onOpenReports={() => navigateTo('reports')}
          onOpenPurchaseOrders={() => navigateTo('purchase-orders')}
          onOpenHelp={() => navigateTo('help-support')}
          onOpenProfile={() => navigateTo('profile')}
        />
      ) : detailId ? (
        <DepartmentHeadRequestDetailsPage
          key={`purchase-request-${detailId}`}
          id={detailId}
          dark={dark}
          canReview={false}
          canReturn={false}
          activeNavPage="requests"
          backLabel="Purchase requests"
          onBack={closeRequestDetails}
          onEditReturned={(id) => openCreateRequest(id)}
          onNavigate={(page) =>
            navigateTo(
              page === 'overview'
                ? 'dashboard'
                : page === 'approvals'
                  ? 'approvals'
                  : page === 'budgets'
                    ? 'budgets'
                    : page === 'reports'
                      ? 'reports'
                      : page === 'purchase-orders'
                        ? 'purchase-orders'
                        : page === 'help'
                          ? 'help-support'
                      : page === 'profile'
                        ? 'profile'
                        : 'requests',
            )
          }
          toggleTheme={toggleTheme}
        />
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
    </CreateRequestContext.Provider>
  );
}

/** Resolve the signed-in browser session before mounting pages that make API calls. */
export function DepartmentHeadWorkspace() {
  const [sessionUser, setSessionUser] = useState<CurrentSessionUser | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void request<{
      authenticated: boolean;
      user: CurrentSessionUser | null;
    }>('/auth/session/', { signal: controller.signal })
      .then((session) => {
        if (controller.signal.aborted) return;
        if (session.authenticated) setPreviewUserId('');
        setSessionUser(session.authenticated ? session.user : null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setSessionUser(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setSessionChecked(true);
      });
    return () => controller.abort();
  }, []);

  if (!sessionChecked) {
    return <div className="p-6 text-sm text-muted" role="status">Checking your session…</div>;
  }

  return (
    <CurrentSessionContext.Provider value={sessionUser}>
      <DepartmentHeadWorkspaceContent />
    </CurrentSessionContext.Provider>
  );
}
