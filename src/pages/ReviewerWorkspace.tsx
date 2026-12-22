import { useEffect, useState } from 'react';
import { CurrentSessionContext, type CurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { CreateRequestContext } from '../components/layout/CreateRequestContext.ts';
import { CreateRequisitionPage } from './requisitions/CreateRequisitionPage.tsx';
import { DelegateSpecificationsPage } from './DelegateSpecificationsPage.tsx';
import { ReviewerDashboardPage } from './ReviewerDashboardPage.tsx';
import { ReviewerApprovalsPage } from './ReviewerApprovalsPage.tsx';
import { ReviewerReportsPage } from './reviewer/ReviewerReportsPage.tsx';
import { ReviewerRequestDetailsPage } from './reviewer/ReviewerRequestDetailsPage.tsx';
import { ReviewerHelpSupportPage } from './reviewer/ReviewerHelpSupportPage.tsx';
import { ReviewerProfilePage } from './reviewer/ReviewerProfilePage.tsx';
import { ReviewerNotificationsPage } from './reviewer/ReviewerNotificationsPage.tsx';
import { ContractOfficerWorkspace } from './ContractOfficerWorkspace.tsx';
import type { ReviewerNavPage } from '../components/layout/ReviewerSidebar.tsx';
import { ReviewerFrame } from '../components/layout/ReviewerFrame.tsx';
import { ReviewerNavigationContext, ReviewerTopBarContext } from '../components/layout/reviewerNavigation.ts';
import { AccessProvider } from '../access/AccessContext.tsx';
import { roleProfiles } from '../access/roleProfiles.ts';
import { CatalogueSelectionPage } from './CatalogueSelectionPage.tsx';
import DraftsPage from './DraftsPage.tsx';
import { RequestsPage } from './RequestsPage.tsx';
import { ErrorBoundary, PageErrorFallback } from '../app/errors/index.ts';
import { useThemePreference } from '../app/preferences/useThemePreference.ts';
import '../styles/reviewer/typography.css';

type WorkspaceView =
  | 'dashboard'
  | 'requests'
  | 'approvals'
  | 'approval-detail'
  | 'create'
  | 'delegated'
  | 'contracts'
  | 'reports'
  | 'profile'
  | 'notifications'
  | 'help-support'
  | 'item-categorization'
  | 'drafts'
  | 'my-requests';
function readViewFromUrl(): WorkspaceView {
  const { pathname, search } = window.location;
  const params = new URLSearchParams(search);
  if (pathname === '/reviewer/contracts') return 'contracts';
  if (pathname === '/reviewer/approvals')
    return params.get('view') === 'approval-detail' ? 'approval-detail' : 'approvals';
  if (pathname === '/reviewer/purchase-requests') return 'dashboard';
  if (/^\/reviewer\/requests\/\d+$/.test(pathname)) return 'requests';
  if (pathname === '/reviewer/technical-specifications') return 'delegated';
  if (pathname === '/reviewer/reports') return 'reports';
  if (pathname === '/reviewer/help-support') return 'help-support';
  if (pathname === '/reviewer/profile') return 'profile';
  if (pathname === '/reviewer/notifications') return 'notifications';
  if (pathname === '/reviewer/item-categorization') return 'item-categorization';
  if (pathname === '/reviewer/drafts') return 'drafts';
  if (pathname === '/reviewer/my-requests') return 'my-requests';
  if (pathname === '/reviewer/create-request') return 'create';
  // The old separate request form was removed; its address now opens the requisition form.
  if (pathname === '/reviewer/new-request') return 'create';
  const view = params.get('view');
  if (
    view === 'approvals' ||
    view === 'approval-detail' ||
    view === 'create' ||
    view === 'delegated' ||
    view === 'requests' ||
    view === 'dashboard' ||
    view === 'reports' ||
    view === 'profile' ||
    view === 'help-support'
  )
    return view;
  return 'dashboard';
}

const reviewerSafeViews = new Set<WorkspaceView>([
  'dashboard', 'requests', 'approvals', 'approval-detail', 'create', 'delegated',
  'contracts', 'reports', 'profile', 'notifications',
  'help-support', 'item-categorization', 'drafts', 'my-requests',
]);

function readWorkspaceViewFromUrl(): WorkspaceView {
  const view = readViewFromUrl();
  return !reviewerSafeViews.has(view)
    ? 'dashboard'
    : view;
}

function readRequestId() {
  if (new URLSearchParams(window.location.search).get('demo') === '1') return null;
  const pathMatch = window.location.pathname.match(/^\/reviewer\/requests\/(\d+)$/);
  const value = pathMatch?.[1] ?? new URLSearchParams(window.location.search).get('request');
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function clearLegacyDemoRequestUrl() {
  const url = new URL(window.location.href);
  if (url.searchParams.get('demo') !== '1') return;
  const legacyPath = /^\/reviewer\/requests\/\d+$/.test(url.pathname);
  if (legacyPath) {
    url.pathname = '/reviewer';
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

function workspaceUrl(pathname: string) {
  const url = new URL(window.location.href);
  url.pathname = pathname;
  url.searchParams.delete('view');
  url.searchParams.delete('request');
  url.searchParams.delete('demo');
  return `${url.pathname}${url.search}${url.hash}`;
}

const viewPath: Record<WorkspaceView, string> = {
  dashboard: '/reviewer',
  requests: '/reviewer',
  approvals: '/reviewer/approvals',
  'approval-detail': '/reviewer/approvals',
  create: '/reviewer/create-request',
  delegated: '/reviewer/technical-specifications',
  reports: '/reviewer/reports',
  'help-support': '/reviewer/help-support',
  profile: '/reviewer/profile',
  notifications: '/reviewer/notifications',
  'item-categorization': '/reviewer/item-categorization',
  drafts: '/reviewer/drafts',
  'my-requests': '/reviewer/my-requests',
  contracts: '/reviewer/contracts',
};

function ReviewerWorkspaceTool({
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
  onNavigate: (page: ReviewerNavPage) => void;
  onOtherRequest: () => void;
  onEditDraft: (draftId: number, entry?: 'review') => void;
}) {
  const draftsWorkspace = view === 'drafts';
  return (
    <ReviewerFrame
      layout={draftsWorkspace ? 'app' : 'page'}
      dark={dark}
      toggleTheme={toggleTheme}
      activePage="requests"
      activeRequestItem={activeRequestItem}
      className={draftsWorkspace ? 'reviewer-drafts-workspace' : undefined}
      onNavigate={onNavigate}
      mainClassName={draftsWorkspace ? 'w-full px-4 pt-7 pb-6' : 'purchase-main reviewer-requests'}
    >
          {/* Phase 3c-1: a page that crashes shows a message here; the sidebar keeps working. */}
          <ErrorBoundary resetKeys={[view]} fallback={({ reset }) => <PageErrorFallback reset={reset} />}>
          {view === 'item-categorization' ? (
            <CatalogueSelectionPage onOtherRequest={onOtherRequest} onEditDraft={onEditDraft} />
          ) : (
            <DraftsPage onEditDraft={onEditDraft} />
          )}
          </ErrorBoundary>
    </ReviewerFrame>
  );
}

function ReviewerWorkspaceContent() {
  const [view, setView] = useState<WorkspaceView>(readWorkspaceViewFromUrl);
  const { dark, toggleTheme } = useThemePreference();
  const [createRequestOpen, setCreateRequestOpen] = useState(() => readWorkspaceViewFromUrl() === 'create');
  const [draftToEditId, setDraftToEditId] = useState<number | undefined>(() => {
    const value = Number(new URLSearchParams(window.location.search).get('draft'));
    return value > 0 ? value : undefined;
  });
  const [detailId, setDetailId] = useState<number | null>(readRequestId);
  const [, setMobileNavOpen] = useState(false);

  useEffect(() => {
    clearLegacyDemoRequestUrl();
  }, []);


  useEffect(() => {
    const handleHistoryNavigation = () => {
      clearLegacyDemoRequestUrl();
      const nextView = readWorkspaceViewFromUrl();
      setView(nextView);
      setDetailId(readRequestId());
      setCreateRequestOpen(nextView === 'create');
      const draftId = Number(new URLSearchParams(window.location.search).get('draft'));
      setDraftToEditId(draftId > 0 ? draftId : undefined);
    };
    window.addEventListener('popstate', handleHistoryNavigation);
    return () => window.removeEventListener('popstate', handleHistoryNavigation);
  }, []);

  function navigateTo(nextView: WorkspaceView) {
    if (!reviewerSafeViews.has(nextView)) return;
    const path = viewPath[nextView];
    window.history.pushState({ reviewerView: nextView }, '', workspaceUrl(path));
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
    window.history.pushState(
      { reviewerView: 'requests', reviewerRequest: Boolean(id) },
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
    url.searchParams.set('view', 'approval-detail');
    url.searchParams.set('request', String(requestId));
    window.history.pushState(
      { reviewerView: 'approval-detail', reviewerRequest: true },
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    setView('approval-detail');
    setDetailId(null);
    setCreateRequestOpen(false);
  }

  function closeRequestDetails() {
    navigateTo('my-requests');
  }

  function closeCreateRequest() {
    const returnToDrafts = draftToEditId !== undefined &&
      new URLSearchParams(window.location.search).get('step') === 'review';
    setCreateRequestOpen(false);
    setDraftToEditId(undefined);
    if (view === 'create') navigateTo(returnToDrafts ? 'drafts' : 'dashboard');
  }

  function openCreateRequest(draftId?: number, entry?: 'review') {
    const url = new URL(workspaceUrl(viewPath.create), window.location.origin);
    if (draftId) url.searchParams.set('draft', String(draftId));
    if (draftId && entry === 'review') url.searchParams.set('step', 'review');
    window.history.pushState({ reviewerView: 'create' }, '', `${url.pathname}${url.search}`);
    setView('create');
    setDetailId(null);
    setDraftToEditId(draftId);
    setCreateRequestOpen(true);
  }

  function navigateFromSidebar(page: ReviewerNavPage) {
    if (page === 'overview') navigateTo('dashboard');
    else if (page === 'requests') navigateTo('dashboard');
    else if (page === 'approvals') navigateTo('approvals');
    else if (page === 'contracts') navigateTo('contracts');
    else if (page === 'reports') navigateTo('reports');
    else if (page === 'profile') navigateTo('profile');
    else if (page === 'help') navigateTo('help-support');
  }

  const topBarActions = {
    openPage: (page: string) => {
      if (page === 'Dashboard') navigateTo('dashboard');
      else if (page === 'Item Categorization') navigateTo('item-categorization');
      else if (page === 'Purchase Requests' || page === 'Requests') navigateTo('approvals');
      else if (page === 'My Requests') navigateTo('my-requests');
      else if (page === 'Create Purchase Request' || page === 'Create Requisition') openCreateRequest();
      else if (page === 'Technical specifications') navigateTo('delegated');
      else if (page === 'Reports') navigateTo('reports');
      else if (page === 'Contracts') navigateTo('contracts');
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
    <AccessProvider value={{ profile: roleProfiles.reviewer, isDevelopmentPreview: false }}>
    <ReviewerTopBarContext.Provider value={topBarActions}>
    <ReviewerNavigationContext.Provider value={navigateFromSidebar}>
    <CreateRequestContext.Provider value={() => openCreateRequest()}>
      {/* Phase 3c-1: each Reviewer page draws its own sidebar, so a crash is caught here. */}
      <ErrorBoundary
        resetKeys={[view, detailId]}
        fallback={({ reset }) => (
          <div className={`reviewer-screen ${dark ? 'theme-dark dark' : 'theme-light'} min-h-screen bg-surface`}>
            <PageErrorFallback reset={reset} onGoHome={() => { reset(); navigateTo('dashboard'); }} />
          </div>
        )}
      >
      {createRequestOpen ? (
        <CreateRequisitionPage
          key={draftToEditId ?? 'reviewer-new-requisition'}
          dark={dark}
          draftId={draftToEditId}
          startAtReview={new URLSearchParams(window.location.search).get('step') === 'review'}
          reviewerLayout
          toggleTheme={toggleTheme}
          onCancel={closeCreateRequest}
          onBackToRequests={() => { setCreateRequestOpen(false); navigateTo('my-requests'); }}
          onDepartmentNavigate={navigateFromSidebar}
          onSubmitted={(requestId) => {
            closeCreateRequest();
            if (requestId) openRequest(String(requestId));
          }}
        />
      ) : view === 'approvals' ? (
        <ReviewerApprovalsPage
          catalogueTable
          dark={dark}
          toggleTheme={toggleTheme}
          onReviewRequest={openApprovalDetail}
          showApprovalHistory={false}
          showBreadcrumb={false}
        />
      ) : view === 'approval-detail' &&
        Number(new URLSearchParams(window.location.search).get('request')) > 0 ? (
        <ReviewerRequestDetailsPage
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
            else if (page === 'Dashboard') navigateTo('dashboard');
            else navigateTo('dashboard');
          }}
        />
      ) : view === 'item-categorization' || view === 'drafts' ? (
        <ReviewerWorkspaceTool
          view={view}
          activeRequestItem={view === 'drafts' ? 'drafts' : 'categorization'}
          dark={dark}
          toggleTheme={toggleTheme}
          onNavigate={navigateFromSidebar}
          onOtherRequest={() => openCreateRequest()}
          onEditDraft={openCreateRequest}
        />
      ) : view === 'my-requests' ? (
        <ReviewerFrame
          dark={dark}
          toggleTheme={toggleTheme}
          activePage="requests"
          activeRequestItem="my-requests"
          className="reviewer-my-requests-page"
          mainClassName="purchase-main reviewer-requests"
        >
          <ErrorBoundary resetKeys={[view]} fallback={({ reset }) => <PageErrorFallback reset={reset} />}>
            <RequestsPage requestTitle="My Requests" onViewRequest={(id) => openRequest(String(id))} />
          </ErrorBoundary>
        </ReviewerFrame>
      ) : view === 'reports' ? (
        <ReviewerReportsPage dark={dark} toggleTheme={toggleTheme} />
      ) : view === 'contracts' ? (
        <ReviewerFrame
          layout="app"
          dark={dark}
          toggleTheme={toggleTheme}
          activePage="contracts"
          mainClassName="uniform-page"
        >
          <ContractOfficerWorkspace
            page="Contracts"
            navigate={() => undefined}
            readOnly
            showComments
          />
        </ReviewerFrame>
      ) : view === 'profile' ? (
        <ReviewerProfilePage dark={dark} toggleTheme={toggleTheme} />
      ) : view === 'notifications' ? (
        <ReviewerNotificationsPage
          dark={dark}
          toggleTheme={toggleTheme}
          onOpenRequest={(id) => openRequest(String(id))}
        />
      ) : view === 'help-support' ? (
        <ReviewerHelpSupportPage dark={dark} toggleTheme={toggleTheme} />
      ) : view === 'dashboard' ? (
        <ReviewerDashboardPage
          dark={dark}
          toggleTheme={toggleTheme}
          onOpenRequests={() => navigateTo('approvals')}
          onOpenRequest={(id) => openRequest(id)}
          onReviewRequest={openApprovalDetail}
        />
      ) : detailId ? (
        <ReviewerRequestDetailsPage
          key={`purchase-request-${detailId}`}
          id={detailId}
          dark={dark}
          canReview={false}
          canReturn={false}
          activeNavPage="requests"
          activeRequestItem="my-requests"
          backLabel="My requests"
          onBack={closeRequestDetails}
          onOpenRequest={(id) => openRequest(String(id))}
          onEditReturned={(id) => openCreateRequest(id)}
          onNewRequest={() => openCreateRequest()}
          toggleTheme={toggleTheme}
        />
      ) : (
        <ReviewerDashboardPage
          dark={dark}
          toggleTheme={toggleTheme}
          onOpenRequests={() => navigateTo('approvals')}
          onOpenRequest={(id) => openRequest(id)}
          onReviewRequest={openApprovalDetail}
        />
      )}
      </ErrorBoundary>
    </CreateRequestContext.Provider>
    </ReviewerNavigationContext.Provider>
    </ReviewerTopBarContext.Provider>
    </AccessProvider>
  );
}

/** Share the app-verified browser session with reviewer pages. */
export function ReviewerWorkspace({ sessionUser = null }: { sessionUser?: CurrentSessionUser | null }) {
  return (
    <CurrentSessionContext.Provider value={sessionUser}>
      <ReviewerWorkspaceContent />
    </CurrentSessionContext.Provider>
  );
}
