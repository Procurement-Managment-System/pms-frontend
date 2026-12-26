import { apiUrl } from '../../api/client.ts';

function signInUrl() {
  const localOrigin = import.meta.env.DEV && import.meta.env.VITE_LOCAL_SSO_ORIGIN?.trim();
  if (localOrigin && localOrigin !== window.location.origin) return new URL('/', localOrigin).href;
  return apiUrl('/auth/sso/login/');
}

export function GreenHillSignInStatus({ message, signedOut = false }: { message?: string; signedOut?: boolean }) {
  return (
    <main className="grid min-h-screen place-items-center bg-brand-50 p-4 font-sans text-brand-950">
      <section className="w-full max-w-sm rounded-card border border-brand-100 bg-white p-8 shadow-card">
        <p className="mb-2 text-sm font-semibold text-brand-700">GreenHill Schools</p>
        <h1 className="mb-5 text-2xl font-semibold text-brand-950">Sign in to PMS</h1>
        {message && <p role="alert" className="mb-5 text-sm text-danger-text">{message}</p>}
        {!message && signedOut && <p role="status" className="mb-5 text-sm">You signed out of PMS.</p>}
        <a className="block rounded-control bg-brand-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600" href={signInUrl()}>Continue to GreenHill Auth</a>
      </section>
    </main>
  );
}
