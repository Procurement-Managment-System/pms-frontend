import { useEffect, useState } from 'react';
import { request } from '../../api/client.ts';
import type { CurrentSessionUser } from '../../access/CurrentSessionContext.ts';

/**
 * Asks the backend who is signed in. `checked` is false until it answers; `user` is null when
 * nobody is signed in or the check fails. Skipped entirely for public links.
 */
export function useSession({ skip }: { skip: boolean }) {
  const [checked, setChecked] = useState(false);
  const [user, setUser] = useState<CurrentSessionUser | null>(null);

  useEffect(() => {
    if (skip) return;

    const controller = new AbortController();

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

    return () => controller.abort();
  }, [skip]);

  /** Called by the login page once sign-in succeeds. */
  const signIn = (signedIn: CurrentSessionUser) => {
    setUser(signedIn);
    setChecked(true);
  };

  return { checked, user, signIn };
}
