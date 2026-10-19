import { useEffect, useState } from 'react';
import { CreatePurchaseRequestPage } from './CreatePurchaseRequestPage';
import { DelegateSpecificationsPage } from './DelegateSpecificationsPage';
import { DepartmentHeadPurchaseRequestsPage } from './DepartmentHeadPurchaseRequestsPage';
import { DepartmentDashboardPage } from './DepartmentDashboardPage';

type WorkspaceView = 'dashboard' | 'requests' | 'create' | 'delegated';

function readViewFromUrl(): WorkspaceView {
  const view = new URLSearchParams(window.location.search).get('view');
  return view === 'create' || view === 'delegated' || view === 'requests' || view === 'dashboard' ? view : 'dashboard';
}

export function DepartmentHeadWorkspace() {
  const [view, setView] = useState<WorkspaceView>(readViewFromUrl);
  const [dark, setDark] = useState(() => window.localStorage.getItem('greenhill.pms.theme') === 'dark');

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
  }

  useEffect(() => {
    const handleHistoryNavigation = () => setView(readViewFromUrl());
    window.addEventListener('popstate', handleHistoryNavigation);
    return () => window.removeEventListener('popstate', handleHistoryNavigation);
  }, []);

  function navigateTo(nextView: WorkspaceView) {
    const url = new URL(window.location.href);
    if (nextView === 'requests') url.searchParams.delete('view');
    else url.searchParams.set('view', nextView);
    window.history.pushState({ departmentHeadView: nextView }, '', `${url.pathname}${url.search}${url.hash}`);
    setView(nextView);
  }

  if (view === 'create') {
    return (
      <CreatePurchaseRequestPage
        key="new-purchase-request"
        startFresh
        dark={dark}
        toggleTheme={toggleTheme}
        onNavigate={(page) => {
          if (page === 'Dashboard') navigateTo('dashboard');
          if (page === 'Purchase Requests') navigateTo('requests');
          if (page === 'Technical specifications') navigateTo('delegated');
        }}
      />
    );
  }

  if (view === 'delegated') {
    return <DelegateSpecificationsPage dark={dark} toggleTheme={toggleTheme} onNavigate={() => navigateTo('requests')} />;
  }

  if (view === 'dashboard') {
    return <DepartmentDashboardPage dark={dark} toggleTheme={toggleTheme} onOpenRequests={() => navigateTo('requests')} onOpenRequest={(id) => openRequest(id)} />;
  }

  return (
    <DepartmentHeadPurchaseRequestsPage
      dark={dark}
      toggleTheme={toggleTheme}
      onCreateRequest={() => navigateTo('create')}
      onOpenDelegations={() => navigateTo('delegated')}
      onOpenDashboard={() => navigateTo('dashboard')}
    />
  );
}
