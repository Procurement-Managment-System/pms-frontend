import { useEffect } from 'react';
import { apiUrl } from '../../api/client.ts';

function signInUrl() {
  const localOrigin = import.meta.env.DEV && import.meta.env.VITE_LOCAL_SSO_ORIGIN?.trim();
  if (localOrigin && localOrigin !== window.location.origin) return new URL('/', localOrigin).href;
  return apiUrl('/auth/sso/login/');
}

export function RedirectToGreenHill() {
  useEffect(() => {
    window.location.replace(signInUrl());
  }, []);

  return <p role="status" className="grid min-h-screen place-items-center bg-[#1a2030] text-white">Opening GreenHill Auth…</p>;
}

export function GreenHillSignInStatus({ message }: { message: string }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#1a2030] p-4 text-center text-white">
      <p role={message ? 'alert' : 'status'}>{message || 'You signed out of PMS.'}</p>
      <a className="text-white underline" href={signInUrl()}>Continue to GreenHill Auth</a>
    </main>
  );
}
