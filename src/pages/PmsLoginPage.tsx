import { useCurrentTime } from '../hooks/useCurrentTime.ts';
import { useState, type FormEvent } from 'react';
import { request } from '../api/client.ts';
import type { CurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { SupplierPasswordReset } from './SupplierPasswordReset.tsx';

type Props = {
  onLogin: (user: CurrentSessionUser) => void;
  message?: string;
  ssoEnabled: boolean;
};

export function PmsLoginPage({ onLogin, message, ssoEnabled }: Props) {
  const now = useCurrentTime();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);

    try {
      const session = await request<{
        authenticated: boolean;
        user: CurrentSessionUser | null;
      }>('/auth/login/', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });

      if (!session.authenticated || !session.user) {
        throw new Error('Login succeeded but no user session was returned.');
      }

      onLogin(session.user);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Unable to sign in. Please check your credentials.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      className="min-h-screen flex items-center justify-center p-4 sm:p-8"
      style={{
        backgroundColor: '#F5F5F5',
        fontFamily: 'Montserrat, sans-serif',
      }}
    >
      <div className="w-full max-w-6xl min-h-[680px] overflow-hidden rounded-2xl bg-white shadow-2xl grid lg:grid-cols-2">

        {/* Brand panel */}
        <section
          className="relative hidden lg:flex flex-col justify-between overflow-hidden p-12 xl:p-16 text-white"
          style={{ backgroundColor: 'var(--color-brand-blue-500)' }}
        >
          {/* Decorative brand shapes */}
          <div
            className="absolute -right-32 -top-28 h-96 w-96 rounded-full opacity-10"
            style={{ backgroundColor: '#2AA4DD' }}
          />
          <div
            className="absolute -bottom-40 -left-24 h-96 w-96 rounded-full opacity-10"
            style={{ backgroundColor: 'var(--color-brand-700)' }}
          />
          <div
            className="absolute right-16 top-1/2 h-40 w-40 -translate-y-1/2 rotate-45 border-2 opacity-20"
            style={{ borderColor: '#F1BA1B' }}
          />

          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div
                className="h-1 w-12 rounded-full"
                style={{ backgroundColor: '#F1BA1B' }}
              />
              <span className="text-xs font-semibold tracking-[0.3em] text-white/70">
                GREENHILL SCHOOLS
              </span>
            </div>

            <div className="mt-20 max-w-md">
              <p
                className="mb-5 text-xs font-bold uppercase tracking-[0.25em]"
                style={{ color: '#F1BA1B' }}
              >
                Procurement Management System
              </p>

              <h1 className="text-4xl font-bold leading-tight xl:text-5xl">
                Excellence in
                <span className="block" style={{ color: '#F1BA1B' }}>
                  Every Decision.
                </span>
              </h1>

              <p className="mt-7 max-w-sm text-base leading-8 text-white/75">
                A central workspace for managing procurement,
                budgets, approvals and institutional resources
                across Greenhill Schools.
              </p>

              <div
                className="mt-10 h-1 w-20 rounded-full"
                style={{ backgroundColor: '#2AA4DD' }}
              />
            </div>
          </div>

          <div className="relative z-10">
            <p className="text-lg font-semibold tracking-wide">
              GREENHILL SCHOOLS
            </p>
            <p
              className="mt-2 text-sm font-medium tracking-widest"
              style={{ color: '#F1BA1B' }}
            >
              Extend your Horizons
            </p>
            <p className="mt-8 text-xs text-white/50">
              © {new Date(now).getFullYear()} Greenhill Schools. All rights reserved.
            </p>
          </div>

          <div
            className="absolute bottom-0 right-0 h-2 w-2/3"
            style={{ backgroundColor: '#F1BA1B' }}
          />
        </section>

        {/* Login panel */}
        <section className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16 xl:px-20">

          {/* Mobile brand identity */}
          <div className="mb-12 lg:hidden">
            <div className="flex items-center gap-3">
              <div
                className="h-10 w-1.5 rounded-full"
                style={{ backgroundColor: '#F1BA1B' }}
              />
              <div>
                <h1
                  className="text-lg font-bold tracking-wide"
                  style={{ color: '#203468' }}
                >
                  GREENHILL SCHOOLS
                </h1>
                <p className="text-xs tracking-wider" style={{ color: 'var(--color-brand-700)' }}>
                  Extend your Horizons
                </p>
              </div>
            </div>
          </div>

          <div className="mb-10">
            <div
              className="mb-5 inline-flex rounded-md px-3 py-2 text-xs font-bold uppercase tracking-wider"
              style={{
                color: '#203468',
                backgroundColor: '#F5F5F5',
              }}
            >
              Procurement Portal
            </div>

            <h2
              className="text-3xl font-bold tracking-tight sm:text-4xl"
              style={{ color: '#203468' }}
            >
              Welcome back
            </h2>

            <p className="mt-3 text-sm leading-6" style={{ color: 'var(--content, var(--gh-light-content))' }}>
              {ssoEnabled
                ? 'Supplier account access.'
                : 'Sign in to access your procurement workspace.'}
            </p>
          </div>

          {(error || message) && (
            <div role="alert" className="mb-6 rounded-lg border border-sign-in-alert bg-sign-in-alert-bg p-4 text-sm text-sign-in-alert">
              {error || message}
            </div>
          )}

          {ssoEnabled && (
            <div className="mb-6 rounded-lg bg-surface p-4">
              <h3 className="text-sm font-semibold text-sign-in-ink">Supplier sign-in</h3>
              <p className="mt-1 text-sm text-sign-in-ink/70">
                Greenhill staff sign in through GreenHill Auth. This form is for registered suppliers.
              </p>
            </div>
          )}

          {notice && !resetting && (
            <p role="status" className="mb-6 rounded-lg bg-surface p-4 text-sm text-sign-in-ink">{notice}</p>
          )}

          {resetting ? (
            <SupplierPasswordReset
              initialEmail={identifier}
              onCancel={() => setResetting(false)}
              onDone={(email) => {
                setResetting(false);
                setIdentifier(email);
                setPassword('');
                setError('');
                setNotice('Your password has been changed. Sign in with your new password.');
              }}
            />
          ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label
                htmlFor="identifier"
                className="mb-2 block text-sm font-semibold"
                style={{ color: '#203468' }}
              >
                {ssoEnabled ? 'Supplier email address or username' : 'Email address or username'}
              </label>

              <input
                id="identifier"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                placeholder={ssoEnabled ? 'Enter your supplier email or username' : 'Enter your email or username'}
                className="w-full rounded-lg border px-4 py-3.5 text-sm outline-none transition focus:ring-2"
                style={{
                  borderColor: '#D3D4D6',
                  color: '#203468',
                  backgroundColor: '#FFFFFF',
                }}
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="text-sm font-semibold"
                  style={{ color: '#203468' }}
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setResetting(true);
                  }}
                  className="text-xs font-semibold"
                  style={{ color: '#2AA4DD' }}
                >
                  {ssoEnabled ? 'Forgot password?' : 'Supplier? Forgot password'}
                </button>
              </div>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border px-4 py-3.5 pr-20 text-sm outline-none transition"
                  style={{
                    borderColor: '#D3D4D6',
                    color: '#203468',
                    backgroundColor: '#FFFFFF',
                  }}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold"
                  style={{ color: '#2AA4DD' }}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-brand-500 px-5 py-4 text-sm font-bold tracking-wide text-white shadow-md transition enabled:hover:bg-brand-600 enabled:active:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Signing in...' : ssoEnabled ? 'Sign in as a supplier' : 'Sign in to your account'}
            </button>

            <div className="flex items-center gap-3 pt-2">
              <div className="h-px flex-1" style={{ backgroundColor: '#D3D4D6' }} />
              <span className="text-xs" style={{ color: 'var(--content, var(--gh-light-content))' }}>
                GREENHILL SCHOOLS
              </span>
              <div className="h-px flex-1" style={{ backgroundColor: '#D3D4D6' }} />
            </div>
          </form>
          )}

          <p className="mt-10 text-center text-xs leading-6" style={{ color: 'var(--content, var(--gh-light-content))' }}>
            {ssoEnabled
              ? 'Greenhill staff: use the shared GreenHill Auth sign-in.'
              : 'Secure access for authorised Greenhill Schools personnel.'}
          </p>
          <p className="mt-2 text-center text-xs" style={{ color: 'var(--content, var(--gh-light-content))' }}>
            {ssoEnabled ? 'Supplier accounts are created by invitation.' : 'Suppliers register by invitation.'}
          </p>
        </section>
      </div>
    </main>
  );
}


