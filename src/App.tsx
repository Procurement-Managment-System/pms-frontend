import { lazy, useEffect, useState } from 'react';
import { SESSION_EXPIRED_MESSAGE, setActiveWorkspace } from './api/client.ts';
import { assignedWorkspaceProfiles, type AccessProfile } from './access/roleProfiles.ts';
import { SessionWorkspaceContext } from './access/CurrentSessionContext.ts';
import { pathForPage } from './app/routes/pagePaths.ts';
import { publicScreenFor } from './app/public/publicLinks.tsx';
import { GreenHillSignInStatus, RedirectToGreenHill } from './app/session/GreenHillSignIn.tsx';
import { AccessNotConfigured } from './app/session/AccessNotConfigured.tsx';
import { UnavailableWorkspaceAddress } from './app/routes/UnavailableWorkspaceAddress.tsx';
import { canOpenWorkspaceAddress, unavailableWorkspaceMessage } from './app/routes/workspaceAddress.ts';
import { useSession } from './app/session/useSession.ts';
import { ToastViewport } from './components/layout/ToastViewport.tsx';
import { CatalogueCartProvider } from './components/procurement/CatalogueCart.tsx';
import { InlineAlert } from './design-system/index.ts';
import { openNativeDatePicker } from './design-system/ui/DatePicker/openNativeDatePicker.ts';
import { PmsLoginPage } from './pages/PmsLoginPage.tsx';

const AdminApp = lazy(() => import('./app/admin/AdminApp.tsx').then(({ AdminApp }) => ({ default: AdminApp })));
const ReviewerWorkspace = lazy(() => import('./pages/ReviewerWorkspace.tsx').then(({ ReviewerWorkspace }) => ({ default: ReviewerWorkspace })));

/**
 * The app's entry point. In order:
 * 1. public links that need no sign-in (supplier onboarding and invitations, external approvals,
 *    committee evaluations);
 * 2. the session check, then the login page or an "access not configured" screen;
 * 3. the Reviewer workspace or the main app, for the signed-in role.
 *
 * Everything else lives under src/app/ (Phase 3c-2), so this file rarely needs editing.
 */
export default function App() {
  useEffect(() => {
    document.addEventListener('click', openNativeDatePicker);
    return () => document.removeEventListener('click', openNativeDatePicker);
  }, []);
  const publicScreen = publicScreenFor(window.location);
  const session = useSession({ skip: publicScreen !== null });
  const [workspace, setWorkspace] = useState<{ userId: string; profileId: AccessProfile['id'] } | null>(null);

  if (publicScreen) return publicScreen;

  if (!session.checked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#1a2030] text-sm text-white">
        Checking your PMS session...
      </div>
    );
  }

  if (session.unavailable) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#1a2030] p-4 text-center text-white">
        <p role="alert">PMS could not check your session right now.</p>
        <button type="button" className="underline" onClick={session.retry}>Try again</button>
      </main>
    );
  }

  if (!session.user) {
    setActiveWorkspace('');
    const path = window.location.pathname.replace(/\/$/, '') || '/';
    const supplierSignIn = path === '/supplier/sign-in';
    if (session.ssoEnabled && !supplierSignIn) {
      const signInError = session.message === SESSION_EXPIRED_MESSAGE ? '' : session.message;
      return signInError || path === '/signed-out'
        ? <GreenHillSignInStatus message={signInError} />
        : <RedirectToGreenHill />;
    }
    return (
      <PmsLoginPage
        onLogin={(user) => {
          if (supplierSignIn) window.history.replaceState(window.history.state, '', '/');
          session.signIn(user);
        }}
        message={session.message}
        ssoEnabled={session.ssoEnabled}
      />
    );
  }

  const user = session.user;
  const profiles = assignedWorkspaceProfiles(user.roles);
  const access = (workspace?.userId === user.id && profiles.find((profile) => profile.id === workspace.profileId))
    || profiles[0];
  const selectWorkspace = (profileId: AccessProfile['id']) => {
    const profile = profiles.find((entry) => entry.id === profileId);
    if (!profile || profile.id === access?.id) return;
    window.history.replaceState({}, '', pathForPage(profile.landingPage) ?? '/');
    setWorkspace({ userId: user.id, profileId });
  };
  // Every API call from here on carries this workspace, so the backend applies its rules.
  setActiveWorkspace(access?.id ?? '');
  if (!access) return <AccessNotConfigured />;

  // Legacy personal-settings bookmarks now return to the user's own workspace.
  if (/^\/(?:personal-settings|reviewer\/profile)\/?$/.test(window.location.pathname)) {
    window.history.replaceState({}, '', '/');
  }
  if (!canOpenWorkspaceAddress(access, window.location.pathname)) {
    return <UnavailableWorkspaceAddress />;
  }

  const owner = String(session.user.id);
  const notice = new URLSearchParams(window.location.search).get('pageUnavailable') === '1'
    ? <InlineAlert tone="info" className="workspace-access-notice rounded-none border-x-0 border-t-0">{unavailableWorkspaceMessage}</InlineAlert>
    : null;
  return (
    <SessionWorkspaceContext.Provider value={{ profiles, select: selectWorkspace }}>
      <CatalogueCartProvider key={owner} owner={owner}>
        {notice}
        {access.id === 'reviewer' ? (
          <ReviewerWorkspace key={access.id} sessionUser={user} />
        ) : (
          <AdminApp key={access.id} authenticatedAccess={access} sessionUser={user} />
        )}
        {access.id === 'reviewer' && <ToastViewport />}
      </CatalogueCartProvider>
    </SessionWorkspaceContext.Provider>
  );
}
