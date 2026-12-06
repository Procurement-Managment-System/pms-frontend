import { lazy } from 'react';
import { accessProfileForRoles } from './access/roleProfiles.ts';
import { publicScreenFor } from './app/public/publicLinks.tsx';
import { AccessNotConfigured } from './app/session/AccessNotConfigured.tsx';
import { UnavailableWorkspaceAddress } from './app/routes/UnavailableWorkspaceAddress.tsx';
import { canOpenWorkspaceAddress, unavailableWorkspaceMessage } from './app/routes/workspaceAddress.ts';
import { useSession } from './app/session/useSession.ts';
import { ToastViewport } from './components/layout/ToastViewport.tsx';
import { CatalogueCartProvider } from './components/procurement/CatalogueCart.tsx';
import { PmsLoginPage } from './pages/PmsLoginPage.tsx';

const AdminApp = lazy(() => import('./app/admin/AdminApp.tsx').then(({ AdminApp }) => ({ default: AdminApp })));
const DepartmentHeadWorkspace = lazy(() => import('./pages/DepartmentHeadWorkspace.tsx').then(({ DepartmentHeadWorkspace }) => ({ default: DepartmentHeadWorkspace })));

/**
 * The app's entry point. In order:
 * 1. public links that need no sign-in (supplier onboarding and invitations, external approvals,
 *    committee evaluations);
 * 2. the session check, then the login page or an "access not configured" screen;
 * 3. the Department Head workspace or the main app, for the signed-in role.
 *
 * Everything else lives under src/app/ (Phase 3c-2), so this file rarely needs editing.
 */
export default function App() {
  const publicScreen = publicScreenFor(window.location);
  const session = useSession({ skip: publicScreen !== null });

  if (publicScreen) return publicScreen;

  if (!session.checked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Checking your PMS session...
      </div>
    );
  }

  if (!session.user) return <PmsLoginPage onLogin={session.signIn} message={session.message} />;

  const access = accessProfileForRoles(session.user.roles);
  if (!access) return <AccessNotConfigured />;

  if (!canOpenWorkspaceAddress(access, window.location.pathname)) {
    return <UnavailableWorkspaceAddress />;
  }

  const owner = String(session.user.id);
  const notice = new URLSearchParams(window.location.search).get('pageUnavailable') === '1'
    ? <p className="bg-[#F5F5F5] px-4 py-2 text-sm text-[#203468]" role="status">{unavailableWorkspaceMessage}</p>
    : null;
  if (access.id === 'department-head') {
    return (
      <CatalogueCartProvider key={owner} owner={owner}>
        {notice}
        <DepartmentHeadWorkspace sessionUser={session.user} />
        <ToastViewport />
      </CatalogueCartProvider>
    );
  }

  return (
    <CatalogueCartProvider key={owner} owner={owner}>
      {notice}
      <AdminApp authenticatedAccess={access} sessionUser={session.user} />
    </CatalogueCartProvider>
  );
}
