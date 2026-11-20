import { useState } from 'react';
import { logout } from '../../services/logout.ts';

/** Shown when someone is signed in but has no PMS role the app recognises. */
export function AccessNotConfigured() {
  const [logoutError, setLogoutError] = useState('');
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <section className="max-w-lg rounded-xl border bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Account access not configured</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Your account is authenticated, but no recognized PMS role has been assigned. Please
          contact your system administrator to have your access configured.
        </p>
        <button
          className="mt-6 rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white"
          onClick={() => {
            setLogoutError('');
            void logout().catch((reason: unknown) => {
              setLogoutError(
                reason instanceof Error ? reason.message : 'Unable to sign out. Please try again.',
              );
            });
          }}
        >
          Log out
        </button>
        {logoutError && <p role="alert">{logoutError}</p>}
      </section>
    </main>
  );
}
