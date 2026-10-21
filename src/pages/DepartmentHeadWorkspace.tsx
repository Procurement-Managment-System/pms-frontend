import { useEffect, useState } from 'react';
import { CreateRequisitionModal } from '../components/requisitions/CreateRequisitionModal.tsx';
import { DelegateSpecificationsPage } from './DelegateSpecificationsPage.tsx';
import { DepartmentHeadPurchaseRequestsPage } from './DepartmentHeadPurchaseRequestsPage.tsx';
import { DepartmentDashboardPage } from './DepartmentDashboardPage.tsx';
import { DepartmentHeadRequestDetailsPage } from './department-head/DepartmentHeadRequestDetailsPage.tsx';
import { DepartmentHeadBudgetsPage } from './department-head/DepartmentHeadBudgetsPage.tsx';
import { DepartmentHeadBudgetDetailsPage } from './department-head/DepartmentHeadBudgetDetailsPage.tsx';
import type { BudgetMetric } from '../api/budgets/budgetTypes.ts';

type WorkspaceView = 'dashboard' | 'requests' | 'create' | 'delegated' | 'budgets' | 'budget-details';

function readViewFromUrl(): WorkspaceView {
  const view = new URLSearchParams(window.location.search).get('view');
  return view === 'create' || view === 'delegated' || view === 'requests' || view === 'dashboard' || view === 'budgets' || view === 'budget-details' ? view : 'dashboard';
}

export function DepartmentHeadWorkspace() {
  const [view, setView] = useState<WorkspaceView>(readViewFromUrl);
  const [dark, setDark] = useState(() => window.localStorage.getItem('greenhill.pms.theme') === 'dark');
  const [createRequestOpen, setCreateRequestOpen] = useState(() => readViewFromUrl() === 'create');
  const [draftToEditId, setDraftToEditId] = useState<number | undefined>();
  const [requestsVersion, setRequestsVersion] = useState(0);
  const [detailId, setDetailId] = useState<number | null>(() => {
    const value = Number(new URLSearchParams(window.location.search).get('request'));
    return Number.isInteger(value) && value > 0 ? value : null;
  });
  const [budgetMetric, setBudgetMetric] = useState<BudgetMetric>(() => {
    const value = new URLSearchParams(window.location.search).get('budgetMetric');
    return value === 'available' || value === 'commitments' || value === 'utilization' ? value : 'allocation';
  });

  useEffect(() => {
    window.localStorage.setItem('greenhill.pms.theme', dark ? 'dark' : 'light');
  }, [dark]);

  const toggleTheme = () => setDark((current) => !current);

  function openRequest(id?: string) {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'requests');
    if (id) url.searchParams.set('request', id);
    window.history.pushState({ departmentHeadView: 'requests' }, '', `${url.pathname}${url.search}${url.hash}`);
    setView('requests');
    setDetailId(id ? Number(id) : null);
  }

  useEffect(() => {
    const handleHistoryNavigation = () => {
      const nextView = readViewFromUrl();
      setView(nextView);
      const value = Number(new URLSearchParams(window.location.search).get('request'));
      setDetailId(Number.isInteger(value) && value > 0 ? value : null);
      const metric = new URLSearchParams(window.location.search).get('budgetMetric');
      setBudgetMetric(metric === 'available' || metric === 'commitments' || metric === 'utilization' ? metric : 'allocation');
      setCreateRequestOpen(nextView === 'create');
    };
    window.addEventListener('popstate', handleHistoryNavigation);
    return () => window.removeEventListener('popstate', handleHistoryNavigation);
  }, []);

  function navigateTo(nextView: WorkspaceView) {
    const url = new URL(window.location.href);
    url.searchParams.set('view', nextView);
    window.history.pushState({ departmentHeadView: nextView }, '', `${url.pathname}${url.search}${url.hash}`);
    setView(nextView);
    setDetailId(null);
  }

  function closeCreateRequest() {
    setCreateRequestOpen(false);
    setDraftToEditId(undefined);
    if (view === 'create') navigateTo('requests');
  }

  function openBudgetDetails(metric: BudgetMetric) {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'budget-details');
    url.searchParams.set('budgetMetric', metric);
    window.history.pushState({ departmentHeadView: 'budget-details' }, '', `${url.pathname}${url.search}${url.hash}`);
    setBudgetMetric(metric);
    setView('budget-details');
  }

  return (
    <>
      {view === 'delegated' ? (
        <DelegateSpecificationsPage dark={dark} toggleTheme={toggleTheme} onNavigate={() => navigateTo('requests')} />
      ) : view === 'dashboard' ? (
        <DepartmentDashboardPage dark={dark} toggleTheme={toggleTheme} onOpenRequests={() => navigateTo('requests')} onOpenRequest={(id) => openRequest(id)} />
      ) : view === 'budgets' ? (
        <DepartmentHeadBudgetsPage dark={dark} toggleTheme={toggleTheme} onBack={() => navigateTo('requests')} onOpenRequest={(id) => openRequest(String(id))} onOpenDetails={openBudgetDetails} />
      ) : view === 'budget-details' ? (
        <DepartmentHeadBudgetDetailsPage metric={budgetMetric} dark={dark} toggleTheme={toggleTheme} onBack={() => navigateTo('budgets')} onOpenRequest={(id) => openRequest(String(id))} />
      ) : detailId ? (
        <DepartmentHeadRequestDetailsPage id={detailId} dark={dark} onBack={() => {
          const url = new URL(window.location.href); url.searchParams.delete('request'); url.searchParams.set('view', 'requests');
          window.history.pushState({ departmentHeadView: 'requests' }, '', `${url.pathname}${url.search}${url.hash}`);
          setDetailId(null); setView('requests');
        }} />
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
          onOpenDelegations={() => navigateTo('delegated')}
          onOpenDashboard={() => navigateTo('dashboard')}
          onOpenBudgets={() => navigateTo('budgets')}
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
