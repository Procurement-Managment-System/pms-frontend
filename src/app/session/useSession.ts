import { useEffect, useState } from 'react';
import { request, SESSION_EXPIRED_EVENT, SESSION_EXPIRED_MESSAGE } from '../../api/client.ts';
import type { CurrentSessionUser } from '../../access/CurrentSessionContext.ts';

/**
 * Asks the backend who is signed in. `checked` is false until it answers; `user` is null when
 * nobody is signed in or the check fails. Skipped entirely for public links.
 */
export function useSession({ skip }: { skip: boolean }) {
  const [checked, setChecked] = useState(false);
  const [message, setMessage] = useState('');
  const [user, setUser] = useState<CurrentSessionUser | null>(null);

  useEffect(() => {
    if (skip) return;

    const controller = new AbortController();
    function sessionExpired() {
      controller.abort();
      setUser(null);
      setMessage(SESSION_EXPIRED_MESSAGE);
      setChecked(true);
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, sessionExpired);

    void request<{
      authenticated: boolean;
      user: CurrentSessionUser | null;
    }>('/auth/session/', {
      signal: controller.signal,
    })
      .then((session) => {
        if (!controller.signal.aborted) {
          setUser(session.authenticated ? session.user : null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setUser(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setChecked(true);
        }
      });

    return () => {
      controller.abort();
      window.removeEventListener(SESSION_EXPIRED_EVENT, sessionExpired);
    };
  }, [skip]);

  /** Called by the login page once sign-in succeeds. */
  const signIn = (signedIn: CurrentSessionUser) => {
    setMessage('');
    setUser(signedIn);
    setChecked(true);
  };

  return { checked, user, signIn, message };
}
