import { useEffect, useState } from 'react';
import { request, SESSION_EXPIRED_EVENT, SESSION_EXPIRED_MESSAGE } from '../../api/client.ts';
import type { CurrentSessionUser } from '../../access/CurrentSessionContext.ts';
import { REFRESH_SIGN_OUT_MESSAGE, signOutIfRefreshed } from './refreshSignOut.ts';

type SessionResponse = {
  authenticated: boolean;
  user: CurrentSessionUser | null;
  ssoEnabled?: boolean;
  authMethod?: 'greenhill' | null;
};

const signInMessages = new Map([
  ['unavailable', 'GreenHill sign-in is unavailable right now. Please try again.'],
  ['verification_failed', 'GreenHill sign-in could not be verified. Please try again.'],
  ['access_denied', 'Your GreenHill account does not have access to PMS.'],
  ['account_not_linked', 'Contact your PMS administrator to link your GreenHill account.'],
]);

function clearSignInError() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('ssoError')) return;
  url.searchParams.delete('ssoError');
  window.history.replaceState(window.history.state, '', url);
}

export function useSession({ skip }: { skip: boolean }) {
  const [checked, setChecked] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [ssoEnabled, setSsoEnabled] = useState(false);
  const [message, setMessage] = useState(() => {
    if (skip) return '';
    const code = new URLSearchParams(window.location.search).get('ssoError');
    return code ? signInMessages.get(code) ?? '' : '';
  });
  const [user, setUser] = useState<CurrentSessionUser | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (skip) return;

    let pending: AbortController | undefined;
    clearSignInError();

    async function checkSession(initial = false) {
      pending?.abort();
      const controller = new AbortController();
      pending = controller;

      try {
        const session = await request<SessionResponse>('/auth/session/', {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (controller.signal.aborted) return;
        setSsoEnabled(Boolean(session.ssoEnabled));
        if (
          initial && session.authenticated && session.authMethod !== 'greenhill'
          && await signOutIfRefreshed()
        ) {
          if (controller.signal.aborted) return;
          setUser(null);
          setMessage(REFRESH_SIGN_OUT_MESSAGE);
        } else {
          setUser(session.authenticated ? session.user : null);
        }
        setUnavailable(false);
      } catch {
        if (!controller.signal.aborted) setUnavailable(true);
      } finally {
        if (!controller.signal.aborted) setChecked(true);
      }
    }

    function sessionExpired() {
      pending?.abort();
      setUser(null);
      setMessage(SESSION_EXPIRED_MESSAGE);
      setUnavailable(false);
      setChecked(true);
    }

    function pageShown(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setChecked(false);
      void checkSession();
    }

    function visibilityChanged() {
      if (document.visibilityState === 'visible') void checkSession();
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, sessionExpired);
    window.addEventListener('pageshow', pageShown);
    document.addEventListener('visibilitychange', visibilityChanged);
    void checkSession(true);

    return () => {
      pending?.abort();
      window.removeEventListener(SESSION_EXPIRED_EVENT, sessionExpired);
      window.removeEventListener('pageshow', pageShown);
      document.removeEventListener('visibilitychange', visibilityChanged);
    };
  }, [attempt, skip]);

  function signIn(signedIn: CurrentSessionUser) {
    setMessage('');
    setUser(signedIn);
    setChecked(true);
  }

  function retry() {
    setChecked(false);
    setAttempt((value) => value + 1);
  }

  return { checked, user, signIn, message, ssoEnabled, unavailable, retry };
}
