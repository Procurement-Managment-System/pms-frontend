import { useEffect, useState } from 'react';
import { CreateRequisitionModal } from '../components/requisitions/CreateRequisitionModal.tsx';
import { DelegateSpecificationsPage } from './DelegateSpecificationsPage.tsx';
import { DepartmentHeadPurchaseRequestsPage } from './DepartmentHeadPurchaseRequestsPage.tsx';
import { DepartmentDashboardPage } from './DepartmentDashboardPage.tsx';
import { DepartmentHeadRolePreview } from '../components/department-head/DepartmentHeadRolePreview.tsx';
import { DepartmentHeadApprovalsPage } from './DepartmentHeadApprovalsPage.tsx';
import RequestDetailsPage from './RequestDetailsPage.tsx';
import { DepartmentHeadRequestDetailsPage } from './department-head/DepartmentHeadRequestDetailsPage.tsx';
import { DepartmentHeadBudgetsPage } from './department-head/DepartmentHeadBudgetsPage.tsx';
import { DepartmentHeadBudgetDetailsPage } from './department-head/DepartmentHeadBudgetDetailsPage.tsx';
import { DepartmentHeadReportsPage } from './department-head/DepartmentHeadReportsPage.tsx';
import type { BudgetMetric } from '../api/budgets/budgetTypes.ts';

type WorkspaceView =
  | 'dashboard'
  | 'requests'
  | 'approvals'
  | 'approval-detail'
  | 'create'
  | 'delegated'
  | 'budgets'
  | 'budget-details'
  | 'reports';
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
    view === 'reports'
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
  budgets: '/budgets',
  'budget-details': '/budgets',
};

export function DepartmentHeadWorkspace() {
  const [view, setView] = useState<WorkspaceView>(readViewFromUrl);
  const [dark, setDark] = useState(
    () => window.localStorage.getItem('greenhill.pms.theme') === 'dark',
  );
  const [createRequestOpen, setCreateRequestOpen] = useState(() => readViewFromUrl() === 'create');
  const [draftToEditId, setDraftToEditId] = useState<number | undefined>();
  const [requestsVersion, setRequestsVersion] = useState(0);
  const [detailId, setDetailId] = useState<number | null>(readRequestId);
  const [budgetMetric, setBudgetMetric] = useState<BudgetMetric>(readBudgetMetric);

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
    };
    window.addEventListener('popstate', handleHistoryNavigation);
    return () => window.removeEventListener('popstate', handleHistoryNavigation);
  }, []);

  function navigateTo(nextView: WorkspaceView) {
    const path = viewPath[nextView];
    window.history.pushState({ departmentHeadView: nextView }, '', workspaceUrl(path));
    setView(nextView);
    setDetailId(null);
    if (nextView === 'create') setCreateRequestOpen(true);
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
      {view === 'approvals' ? (
        <DepartmentHeadApprovalsPage
          dark={dark}
          toggleTheme={toggleTheme}
          onOpenRequests={() => navigateTo('requests')}
          onOpenDashboard={() => navigateTo('dashboard')}
          onReviewRequest={openApprovalDetail}
        />
      ) : view === 'approval-detail' &&
        Number(new URLSearchParams(window.location.search).get('request')) > 0 ? (
        <RequestDetailsPage
          requestId={new URLSearchParams(window.location.search).get('request') || ''}
          onBack={() => navigateTo('approvals')}
          onEditReturned={(id) => openRequest(String(id))}
          headerAddon={<DepartmentHeadRolePreview />}
        />
      ) : view === 'delegated' ? (
        <DelegateSpecificationsPage
          dark={dark}
          toggleTheme={toggleTheme}
          onNavigate={(page) =>
            navigateTo(
              page === 'Reports' ? 'reports' : page === 'Approvals' ? 'approvals' : 'requests',
            )
          }
        />
      ) : view === 'reports' ? (
        <DepartmentHeadReportsPage dark={dark} toggleTheme={toggleTheme} onNavigate={navigateTo} />
      ) : view === 'dashboard' ? (
        <DepartmentDashboardPage
          dark={dark}
          toggleTheme={toggleTheme}
          onOpenRequests={() => navigateTo('requests')}
          onOpenApprovals={() => navigateTo('approvals')}
          onOpenReports={() => navigateTo('reports')}
          onOpenRequest={(id) => openRequest(String(id))}
        />
      ) : view === 'budgets' ? (
        <DepartmentHeadBudgetsPage
          dark={dark}
          toggleTheme={toggleTheme}
          onBack={() => navigateTo('requests')}
          onOpenRequest={(id) => openRequest(String(id))}
          onOpenDetails={openBudgetDetails}
          onOpenDashboard={() => navigateTo('dashboard')}
          onOpenReports={() => navigateTo('reports')}
        />
      ) : view === 'budget-details' ? (
        <DepartmentHeadBudgetDetailsPage
          metric={budgetMetric}
          dark={dark}
          toggleTheme={toggleTheme}
          onBack={() => navigateTo('budgets')}
          onOpenRequest={(id) => openRequest(String(id))}
          onOpenDashboard={() => navigateTo('dashboard')}
          onOpenReports={() => navigateTo('reports')}
        />
      ) : detailId ? (
        <DepartmentHeadRequestDetailsPage id={detailId} dark={dark} onBack={closeRequestDetails} />
      ) : (
        <DepartmentHeadPurchaseRequestsPage
          dark={dark}
          toggleTheme={toggleTheme}
          reloadToken={requestsVersion}
          onCreateRequest={() => {
            setDraftToEditId(undefined);
            setCreateRequestOpen(true);
          }}
          onEditDraft={(draftId) => {
            setDraftToEditId(draftId);
            setCreateRequestOpen(true);
          }}
          onOpenDashboard={() => navigateTo('dashboard')}
          onOpenApprovals={() => navigateTo('approvals')}
          onOpenBudgets={() => navigateTo('budgets')}
          onOpenReports={() => navigateTo('reports')}
        />
      )}
      {createRequestOpen && (
        <CreateRequisitionModal
          key={draftToEditId ?? 'department-head-new-requisition'}
          dark={dark}
          draftId={draftToEditId}
          onClose={closeCreateRequest}
          onSubmitted={() => {
            closeCreateRequest();
            setRequestsVersion((version) => version + 1);
          }}
          onDraftSaved={() => setRequestsVersion((version) => version + 1)}
        />
      )}
    </>
  );
}
