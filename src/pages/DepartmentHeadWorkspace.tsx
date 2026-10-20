import { useEffect, useState } from 'react';
import { CreateRequisitionModal } from '../components/requisitions/CreateRequisitionModal.tsx';
import { DelegateSpecificationsPage } from './DelegateSpecificationsPage.tsx';
import { DepartmentHeadPurchaseRequestsPage } from './DepartmentHeadPurchaseRequestsPage.tsx';
import { DepartmentDashboardPage } from './DepartmentDashboardPage.tsx';
import { DepartmentHeadRequestDetailPage } from './DepartmentHeadRequestDetailPage.tsx';

type WorkspaceView = 'dashboard' | 'requests' | 'create' | 'delegated';

function readViewFromUrl(): WorkspaceView {
  const view = new URLSearchParams(window.location.search).get('view');
  return view === 'create' || view === 'delegated' || view === 'requests' || view === 'dashboard' ? view : 'dashboard';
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

  return (
    <>
      {view === 'delegated' ? (
        <DelegateSpecificationsPage dark={dark} toggleTheme={toggleTheme} onNavigate={() => navigateTo('requests')} />
      ) : view === 'dashboard' ? (
        <DepartmentDashboardPage dark={dark} toggleTheme={toggleTheme} onOpenRequests={() => navigateTo('requests')} onOpenRequest={(id) => openRequest(id)} />
      ) : detailId ? (
        <DepartmentHeadRequestDetailPage id={detailId} dark={dark} onBack={() => {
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
