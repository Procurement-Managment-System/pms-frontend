import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import { AppErrorFallback, ErrorBoundary } from './app/errors/index.ts';
import './styles.css';
import './styles/integration.css';
import './styles/typography.css';
import './styles/nonApproverDashboard.css';
import './styles/supplierPortalConsistency.css';
import './styles/responsiveShell.css';
import './styles/operations.css';
import './styles/overview.css';
import './styles/lightShell.css';
import './styles/catalogueActions.css';
import './styles/sharedSidebar.css';
import './styles/requesterDashboard.css';
import './design-system/dashboard.css';
import './design-system/referenceNavigation.css';
import './styles/requisitionForm.css';
import './design-system/workspaceSpacing.css';
import './design-system/formControlStates.css';
import './design-system/reviewRefinements.css';
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary fallback={() => <AppErrorFallback />}>
      <React.Suspense fallback={<p role="status" className="p-4 text-sm">Loading PMS...</p>}>
        <App />
      </React.Suspense>
    </ErrorBoundary>
  </React.StrictMode>,
);
