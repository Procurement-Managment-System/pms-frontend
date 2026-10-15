import { useEffect, useState } from 'react';
import { CreatePurchaseRequestPage } from './CreatePurchaseRequestPage';
import { DepartmentHeadPurchaseRequestsPage } from './DepartmentHeadPurchaseRequestsPage';

type WorkspaceView = 'requests' | 'create';

function readViewFromUrl(): WorkspaceView {
  return new URLSearchParams(window.location.search).get('view') === 'create' ? 'create' : 'requests';
}

export function DepartmentHeadWorkspace() {
  const [view, setView] = useState<WorkspaceView>(readViewFromUrl);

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
        onNavigate={(page) => {
          if (page === 'Dashboard' || page === 'Purchase Requests') navigateTo('requests');
        }}
      />
    );
  }

  return <DepartmentHeadPurchaseRequestsPage onCreateRequest={() => navigateTo('create')} />;
}
