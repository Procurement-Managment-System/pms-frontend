import { useEffect, useRef, useState } from 'react';
import { request, SESSION_EXPIRED_EVENT, SESSION_EXPIRED_MESSAGE } from '../../api/client.ts';
import type { CurrentSessionUser } from '../../access/CurrentSessionContext.ts';

type SessionResponse = {
  authenticated: boolean;
  user: CurrentSessionUser | null;
  ssoEnabled?: boolean;
};

const SESSION_CHECK_INTERVAL = 60_000;
const SESSION_CHECK_TIMEOUT = 12_000;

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
  const hasSession = useRef(false);

  useEffect(() => {
    if (skip) return;

    let pending: AbortController | undefined;
    let retryTimer: number | undefined;
    let failures = 0;
    clearSignInError();

    function failedCheck() {
      setUnavailable(true);
      setChecked(true);
      const delay = Math.min(4000 * 2 ** failures++, 30000);
      retryTimer = window.setTimeout(() => {
        retryTimer = undefined;
        visibilityChanged();
      }, delay + Math.random() * 1000);
    }

    async function checkSession() {
      if (pending || retryTimer !== undefined) return;
      const controller = new AbortController();
      pending = controller;
      const timeout = window.setTimeout(() => {
        if (pending !== controller) return;
        controller.abort();
        pending = undefined;
        failedCheck();
      }, SESSION_CHECK_TIMEOUT);

      try {
        const session = await request<SessionResponse>('/auth/session/', {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (controller.signal.aborted) return;
        failures = 0;
        setSsoEnabled(Boolean(session.ssoEnabled));
        if (hasSession.current && !session.authenticated) setMessage(SESSION_EXPIRED_MESSAGE);
        if (session.authenticated) setMessage('');
        hasSession.current = session.authenticated;
        setUser(session.authenticated ? session.user : null);
        setUnavailable(false);
      } catch {
        if (!controller.signal.aborted) failedCheck();
      } finally {
        window.clearTimeout(timeout);
        if (pending === controller) pending = undefined;
        if (!controller.signal.aborted) setChecked(true);
      }
    }

    function sessionExpired() {
      window.clearTimeout(retryTimer);
      retryTimer = undefined;
      pending?.abort();
      pending = undefined;
      hasSession.current = false;
      setUser(null);
      setMessage(SESSION_EXPIRED_MESSAGE);
      setUnavailable(false);
      setChecked(true);
    }

    function pageShown(event: PageTransitionEvent) {
      if (!event.persisted) return;
      if (hasSession.current) setUnavailable(true);
      else setChecked(false);
      void checkSession();
    }

    function visibilityChanged() {
      if (document.visibilityState === 'visible') void checkSession();
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, sessionExpired);
    window.addEventListener('pageshow', pageShown);
    document.addEventListener('visibilitychange', visibilityChanged);
    const recheck = window.setInterval(() => {
      if (hasSession.current && !pending) visibilityChanged();
    }, SESSION_CHECK_INTERVAL);
    void checkSession();

    return () => {
      window.clearTimeout(retryTimer);
      window.clearInterval(recheck);
      pending?.abort();
      window.removeEventListener(SESSION_EXPIRED_EVENT, sessionExpired);
      window.removeEventListener('pageshow', pageShown);
      document.removeEventListener('visibilitychange', visibilityChanged);
    };
  }, [attempt, skip]);

  function signIn(signedIn: CurrentSessionUser) {
    hasSession.current = true;
    setMessage('');
    setUser(signedIn);
    setChecked(true);
  }

  function retry() {
    if (!hasSession.current) setChecked(false);
    setAttempt((value) => value + 1);
  }

  return { checked, user, signIn, message, ssoEnabled, unavailable, retry };
}
