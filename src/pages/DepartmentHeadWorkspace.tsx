import { useEffect, useState } from 'react';
import { DelegateSpecificationsPage } from './DelegateSpecificationsPage.tsx';
import { DepartmentHeadPurchaseRequestsPage } from './DepartmentHeadPurchaseRequestsPage.tsx';
import { DepartmentDashboardPage } from './DepartmentDashboardPage.tsx';
import { DepartmentHeadApprovalsPage } from './DepartmentHeadApprovalsPage.tsx';
import RequestDetailsPage from './RequestDetailsPage.tsx';
import { CreateRequisitionModal } from '../components/requisitions/CreateRequisitionModal.tsx';

type WorkspaceView = 'dashboard' | 'requests' | 'approvals' | 'approval-detail' | 'create' | 'delegated';

function readViewFromUrl(): WorkspaceView {
  const view = new URLSearchParams(window.location.search).get('view');
  return view === 'create' || view === 'delegated' || view === 'requests' || view === 'approvals' || view === 'approval-detail' || view === 'dashboard' ? view : 'dashboard';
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

  function navigateTo(nextView: WorkspaceView, requestId?: number) {
    const url = new URL(window.location.href);
    url.searchParams.set('view', nextView);
    if (nextView === 'approval-detail' && requestId !== undefined) {
      url.searchParams.set('request', String(requestId));
    } else {
      url.searchParams.delete('request');
    }
    window.history.pushState({ departmentHeadView: nextView }, '', `${url.pathname}${url.search}${url.hash}`);
    setView(nextView);
  }

  const approvalRequestId = Number(new URLSearchParams(window.location.search).get('request'));

  if (view === 'create') {
    return (
      <>
        <DepartmentHeadPurchaseRequestsPage
          dark={dark}
          toggleTheme={toggleTheme}
          onCreateRequest={() => navigateTo('create')}
          onOpenDelegations={() => navigateTo('delegated')}
          onOpenDashboard={() => navigateTo('dashboard')}
          onOpenApprovals={() => navigateTo('approvals')}
        />
        <CreateRequisitionModal
          key="new-requisition"
          dark={dark}
          onClose={() => navigateTo('requests')}
          onSubmitted={() => {
            window.dispatchEvent(new CustomEvent('greenhill:records-changed', {
              detail: { path: '/api/requisitions/' },
            }));
            navigateTo('requests');
          }}
          onDraftSaved={() => {
            window.dispatchEvent(new CustomEvent('greenhill:records-changed', {
              detail: { path: '/api/requisitions/' },
            }));
            navigateTo('requests');
          }}
        />
      </>
    );
  }

  if (view === 'delegated') {
    return <DelegateSpecificationsPage dark={dark} toggleTheme={toggleTheme} onNavigate={(page) => {
      if (page === 'Dashboard') navigateTo('dashboard');
      else if (page === 'Approvals') navigateTo('approvals');
      else navigateTo('requests');
    }} />;
  }

  if (view === 'approvals') {
    return (
      <DepartmentHeadApprovalsPage
        dark={dark}
        toggleTheme={toggleTheme}
        onOpenRequests={() => navigateTo('requests')}
        onOpenDashboard={() => navigateTo('dashboard')}
        onReviewRequest={(id) => navigateTo('approval-detail', id)}
      />
    );
  }

  if (view === 'approval-detail' && Number.isInteger(approvalRequestId) && approvalRequestId > 0) {
    return (
      <RequestDetailsPage
        requestId={String(approvalRequestId)}
        onBack={() => navigateTo('approvals')}
        onEditReturned={() => navigateTo('requests')}
      />
    );
  }

  if (view === 'dashboard') {
    return <DepartmentDashboardPage dark={dark} toggleTheme={toggleTheme} onOpenRequests={() => navigateTo('requests')} onOpenApprovals={() => navigateTo('approvals')} onOpenRequest={(id) => openRequest(id)} />;
  }

  return (
    <DepartmentHeadPurchaseRequestsPage
      dark={dark}
      toggleTheme={toggleTheme}
      onCreateRequest={() => navigateTo('create')}
      onOpenDelegations={() => navigateTo('delegated')}
      onOpenDashboard={() => navigateTo('dashboard')}
      onOpenApprovals={() => navigateTo('approvals')}
    />
  );
}

