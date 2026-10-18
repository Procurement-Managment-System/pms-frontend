import { useEffect, useState } from 'react';
import { CreatePurchaseRequestPage } from './CreatePurchaseRequestPage';
import { DelegateSpecificationsPage } from './DelegateSpecificationsPage';
import { DepartmentHeadPurchaseRequestsPage } from './DepartmentHeadPurchaseRequestsPage';

type WorkspaceView = 'requests' | 'create' | 'delegated';

function readViewFromUrl(): WorkspaceView {
  const view = new URLSearchParams(window.location.search).get('view');
  return view === 'create' || view === 'delegated' ? view : 'requests';
}

export function DepartmentHeadWorkspace() {
  const [view, setView] = useState<WorkspaceView>(readViewFromUrl);
  const [dark, setDark] = useState(() => window.localStorage.getItem('greenhill.pms.theme') !== 'light');

  useEffect(() => {
    window.localStorage.setItem('greenhill.pms.theme', dark ? 'dark' : 'light');
  }, [dark]);

  const toggleTheme = () => setDark((current) => !current);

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
          if (page === 'Dashboard' || page === 'Purchase Requests') navigateTo('requests');
          if (page === 'Technical specifications') navigateTo('delegated');
        }}
      />
    );
  }

  if (view === 'delegated') {
    return <DelegateSpecificationsPage dark={dark} toggleTheme={toggleTheme} onNavigate={() => navigateTo('requests')} />;
  }

  return (
    <DepartmentHeadPurchaseRequestsPage
      dark={dark}
      toggleTheme={toggleTheme}
      onCreateRequest={() => navigateTo('create')}
      onOpenDelegations={() => navigateTo('delegated')}
    />
  );
}
