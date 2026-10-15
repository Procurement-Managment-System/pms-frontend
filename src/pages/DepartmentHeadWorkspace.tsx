import { useEffect, useState } from 'react';
import { CreatePurchaseRequestPage } from './CreatePurchaseRequestPage';
import { DepartmentHeadPurchaseRequestsPage } from './DepartmentHeadPurchaseRequestsPage';

type WorkspaceView = 'requests' | 'create';

function readViewFromUrl(): WorkspaceView {
  return new URLSearchParams(window.location.search).get('view') === 'create' ? 'create' : 'requests';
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
    if (nextView === 'create') url.searchParams.set('view', 'create');
    else url.searchParams.delete('view');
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
        }}
      />
    );
  }

  return (
    <DepartmentHeadPurchaseRequestsPage
      dark={dark}
      toggleTheme={toggleTheme}
      onCreateRequest={() => navigateTo('create')}
    />
  );
}
