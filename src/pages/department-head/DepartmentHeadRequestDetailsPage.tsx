import { useState } from 'react';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import { PurchaseRequestsHeader } from '../../components/department-head/PurchaseRequestsHeader.tsx';
import RequestDetailsPage from '../RequestDetailsPage.tsx';
import '../../styles/department-head/createPurchaseRequest.css';
import '../../styles/requests/requests.css';

export function DepartmentHeadRequestDetailsPage({
  id,
  dark,
  toggleTheme = () => window.dispatchEvent(new CustomEvent('greenhill:toggle-theme')),
  onBack,
  onEditReturned = () => {},
  onNewRequest,
  onNavigate = () => {},
  canReview = false,
  canReturn = false,
  activeNavPage = 'requests',
  backLabel,
  demoMode = false,
}: {
  id: number;
  dark: boolean;
  toggleTheme?: () => void;
  onBack: () => void;
  onEditReturned?: (id: number) => void;
  onNewRequest?: () => void;
  onNavigate?: (page: DepartmentHeadNavPage) => void;
  canReview?: boolean;
  canReturn?: boolean;
  activeNavPage?: DepartmentHeadNavPage;
  backLabel?: string;
  demoMode?: boolean;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notice, setNotice] = useState('');

  function navigate(page: DepartmentHeadNavPage) {
    setMobileNavOpen(false);
    if (page === activeNavPage) onBack();
    else onNavigate(page);
  }

  return (
    <div className={`purchase-screen department-head-screen dh-request-details-shell ${dark ? 'theme-dark' : 'theme-light'}`}>
      <DepartmentHeadSidebar
        activePage={activeNavPage}
        dark={dark}
        toggleTheme={toggleTheme}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onNavigate={navigate}
      />
      <div className="purchase-content">
        <PurchaseRequestsHeader
          demoMode={demoMode}
          alignControlsRight
          onOpenMenu={() => setMobileNavOpen((open) => !open)}
          onNotice={setNotice}
          onOpenProfile={() => onNavigate('profile')}
        />
        <main className="purchase-main dh-request-details-main">
          {notice && <p className="department-head-notice" role="status">{notice}</p>}
          <RequestDetailsPage
            requestId={String(id)}
            onBack={onBack}
            onEditReturned={onEditReturned}
            onNewRequest={onNewRequest}
            canReview={canReview}
            canReturn={canReturn}
            showApprovalHistory
            withoutAuth={false}
            backLabel={backLabel ?? (activeNavPage === 'approvals' ? 'Approvals' : 'Purchase requests')}
            isDepartmentHead
            demoMode={demoMode}
          />
        </main>
      </div>
    </div>
  );
}
