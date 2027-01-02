import { lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { setActiveWorkspace } from './api/client.ts';
import { workspaceProfiles, type AccessProfile } from './access/roleProfiles.ts';
import { SessionWorkspaceContext } from './access/CurrentSessionContext.ts';
import { pathForPage } from './app/routes/pagePaths.ts';
import { publicScreenFor } from './app/public/publicLinks.tsx';
import { GreenHillSignInStatus } from './app/session/GreenHillSignIn.tsx';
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
      <div role="status" className="min-h-screen flex items-center justify-center bg-brand-50 text-sm text-brand-950">
        Opening PMS…
      </div>
    );
  }

  if (session.unavailable && !session.user) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-brand-50 p-4 text-center text-brand-950">
        <p role="alert">PMS could not check your session right now.</p>
        <button type="button" className="underline" onClick={session.retry}>Try again</button>
      </main>
    );
  }

  if (!session.user) {
    setActiveWorkspace('');
    const path = window.location.pathname.replace(/\/$/, '') || '/';
    const hasSupplierInvitation = new URLSearchParams(window.location.search).has('supplierInvitation');
    const supplierSignIn = path === '/supplier/sign-in' || hasSupplierInvitation;
    if (session.ssoEnabled && !supplierSignIn) {
      // An unauthenticated or expired session must never start another
      // automatic redirect. One explicit action initiates a fresh SSO flow.
      return <GreenHillSignInStatus message={session.message} signedOut={path === '/signed-out'} />;
    }
    return (
      <PmsLoginPage
        onLogin={(user) => {
          if (supplierSignIn) window.history.replaceState(window.history.state, '', '/');
          session.signIn(user);
        }}
        message={session.message}
        ssoEnabled={session.ssoEnabled}
        supplierMode={supplierSignIn}
      />
    );
  }

  const user = session.user;
  const profiles = workspaceProfiles(user.workspaces);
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

  const hasSupplierInvitation = new URLSearchParams(window.location.search).has('supplierInvitation');
  if (access.id === 'supplier' && (hasSupplierInvitation || /^\/supplier\/sign-in\/?$/.test(window.location.pathname))) {
    window.history.replaceState(window.history.state, '', pathForPage(access.landingPage) ?? '/');
  }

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
        {session.unavailable && <SessionRecovery retry={session.retry} />}
      </CatalogueCartProvider>
    </SessionWorkspaceContext.Provider>
  );
}

// A native modal also pauses interaction with forms rendered in portals.
function SessionRecovery({ retry }: { retry: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="session-recovery" onCancel={(event) => event.preventDefault()}
      className="m-auto max-w-sm rounded-xl bg-white p-5 text-sm text-brand-950 shadow-lg backdrop:bg-black/20 dark:bg-gray-900 dark:text-white">
      <p id="session-recovery" role="status">Reconnecting to PMS. Your work is paused while we verify your session.</p>
      <button type="button" className="mt-3 underline" onClick={retry}>Try again</button>
    </dialog>
  );
}
