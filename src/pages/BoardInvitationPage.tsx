import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { LuCheck, LuLock, LuShieldCheck } from 'react-icons/lu';
import {
  boardInvitationsApi,
  type PublicBoardInvitation,
} from '../api/board/boardInvitations.ts';
import { ApiError } from '../api/client.ts';
import { formatDate, formatDateTime, formatMoney } from '../lib/format/index.ts';

/** Brand colours from the staff login page (PmsLoginPage), so both pages look the same. */
const NAVY = '#203468';
const GOLD = '#F1BA1B';
const BLUE = '#2AA4DD';
const PLUM = 'var(--color-brand-700)';
const LINE = '#D3D4D6';
const MUTED = '#64748B';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'invalid' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; invitation: PublicBoardInvitation };

const inputClass = 'w-full rounded-lg border px-4 py-3.5 text-sm outline-none transition focus:ring-2';
const inputStyle = { borderColor: LINE, color: NAVY, backgroundColor: '#FFFFFF' };

/**
 * The page a person opens from a Board invitation email. They see who invited them and which
 * request, set up an account (or confirm their password if an earlier invitation already
 * created one), and are signed in to the Board workspace. Expired, used and withdrawn links get
 * a clear message instead of the form.
 */
export function BoardInvitationPage({ token }: { token: string }) {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    boardInvitationsApi
      .open(token, controller.signal)
      .then((invitation) => {
        if (!controller.signal.aborted) setState({ kind: 'ready', invitation });
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        if (reason instanceof ApiError && reason.status === 404) setState({ kind: 'invalid' });
        else
          setState({
            kind: 'error',
            message: reason instanceof Error ? reason.message : 'This invitation could not be opened.',
          });
      });
    return () => controller.abort();
  }, [token]);

  const invitation = state.kind === 'ready' ? state.invitation : null;

  return (
    <main
      className="flex min-h-screen items-center justify-center p-4 sm:p-8"
      style={{ backgroundColor: '#F5F5F5', fontFamily: 'Montserrat, sans-serif' }}
    >
      <div className="grid min-h-[680px] w-full max-w-6xl overflow-hidden rounded-2xl bg-white shadow-2xl lg:grid-cols-2">
        <BrandPanel invitation={invitation} />
        <section className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16 xl:px-20">
          <MobileBrand />
          {state.kind === 'loading' && (
            <p className="text-sm" style={{ color: MUTED }} role="status">
              Opening your invitation…
            </p>
          )}
          {state.kind === 'invalid' && (
            <Closed
              title="This invitation link isn't valid"
              message="The link may be incomplete, or it was replaced by a newer invitation. Open the latest invitation email, or ask the Chief Financial Officer to send you a new one."
            />
          )}
          {state.kind === 'error' && <Closed title="We couldn't open this invitation" message={state.message} />}
          {invitation && invitation.status === 'EXPIRED' && (
            <Closed
              title="This invitation has expired"
              message={
                <>
                  <b className="mb-1 block">
                    The link to {invitation.request.reference} expired on {formatDate(invitation.expires_at)}.
                  </b>
                  Ask {invitation.invited_by || 'the Chief Financial Officer'} to send you a new invitation. If you
                  already set up your account, sign in instead.
                </>
              }
              intro="Invitation links work once and only for a limited time, to keep procurement information safe."
            />
          )}
          {invitation && (invitation.status === 'ACCEPTED' || invitation.status === 'REVOKED') && (
            <Closed
              title={invitation.status === 'ACCEPTED' ? 'This invitation has already been used' : 'This invitation was withdrawn'}
              message={
                invitation.status === 'ACCEPTED'
                  ? 'Your account is already set up. Sign in with your email and password to open the request.'
                  : `${invitation.invited_by || 'The Chief Financial Officer'} withdrew this invitation, so the link no longer works. Contact them if you think this is a mistake.`
              }
            />
          )}
          {invitation && invitation.status === 'PENDING' && <SetupForm token={token} invitation={invitation} />}
        </section>
      </div>
    </main>
  );
}

function BrandPanel({ invitation }: { invitation: PublicBoardInvitation | null }) {
  const request = invitation?.request;
  const expired = invitation?.status === 'EXPIRED';
  return (
    <section
      className="relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex xl:p-16"
      style={{ backgroundColor: NAVY }}
    >
      <div className="absolute -right-32 -top-28 h-96 w-96 rounded-full opacity-10" style={{ backgroundColor: BLUE }} />
      <div className="absolute -bottom-40 -left-24 h-96 w-96 rounded-full opacity-10" style={{ backgroundColor: PLUM }} />
      <div
        className="absolute right-16 top-1/2 h-40 w-40 -translate-y-1/2 rotate-45 border-2 opacity-20"
        style={{ borderColor: GOLD }}
      />

      <div className="relative z-10">
        <div className="flex items-center gap-3">
          <div className="h-1 w-12 rounded-full" style={{ backgroundColor: GOLD }} />
          <span className="text-xs font-semibold tracking-[0.3em] text-white/70">GREENHILL SCHOOLS</span>
        </div>

        <p
          className="mb-5 mt-14 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.25em]"
          style={{ color: GOLD }}
        >
          <LuShieldCheck size={15} aria-hidden="true" />
          Board invitation
        </p>
        <h1 className="text-4xl font-bold leading-tight">
          A decision needs
          <span className="block" style={{ color: GOLD }}>
            the Board.
          </span>
        </h1>
        <p className="mt-6 max-w-md text-base leading-7 text-white/75">
          {invitation
            ? `${invitation.invited_by || 'The Chief Financial Officer'}, Chief Financial Officer, has invited you to review a procurement request${expired ? '.' : ' and record your decision.'}`
            : 'You have been invited to review a procurement request for the Board.'}
        </p>

        {request && (
          <div
            className="relative z-10 mt-8 rounded-xl border p-4"
            style={{ borderColor: 'rgb(255 255 255 / 18%)', backgroundColor: 'rgb(32 52 104 / 85%)' }}
          >
            <p className="mb-2 mt-0 text-[11px] font-bold uppercase tracking-[0.15em]" style={{ color: GOLD }}>
              Request for review
            </p>
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <b className="block text-base">{request.title}</b>
                <span className="text-sm text-white/70">
                  {[request.reference, request.department, request.school].filter(Boolean).join(' · ')}
                </span>
              </div>
              <div className="shrink-0 whitespace-nowrap text-right">
                {request.total && <b className="block text-base">{formatMoney(request.total)}</b>}
                {invitation?.decision_due && (
                  <span className="text-sm text-white/70">Decide by {formatDate(invitation.decision_due)}</span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="relative z-10">
        <p className="text-lg font-semibold tracking-wide">GREENHILL SCHOOLS</p>
        <p className="mt-2 text-sm font-medium tracking-widest" style={{ color: GOLD }}>
          Extend your Horizons
        </p>
        {invitation && (
          <p className="mt-6 text-xs text-white/50">
            Invitation sent {formatDate(invitation.invited_at)} ·{' '}
            {expired ? `expired ${formatDate(invitation.expires_at)}` : `expires ${formatDateTime(invitation.expires_at)}`}
          </p>
        )}
      </div>
      <div className="absolute bottom-0 right-0 h-2 w-2/3" style={{ backgroundColor: GOLD }} />
    </section>
  );
}

function MobileBrand() {
  return (
    <div className="mb-10 lg:hidden">
      <div className="flex items-center gap-3">
        <div className="h-10 w-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
        <div>
          <p className="text-lg font-bold tracking-wide" style={{ color: NAVY }}>
            GREENHILL SCHOOLS
          </p>
          <p className="text-xs tracking-wider" style={{ color: PLUM }}>
            Extend your Horizons
          </p>
        </div>
      </div>
    </div>
  );
}

function Heading({ title, intro }: { title: string; intro: string }) {
  return (
    <div className="mb-8">
      <div
        className="mb-5 inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold uppercase tracking-wider"
        style={{ color: NAVY, backgroundColor: '#F5F5F5' }}
      >
        <LuShieldCheck size={14} aria-hidden="true" />
        Board Portal
      </div>
      <h2 className="text-3xl font-bold tracking-tight" style={{ color: NAVY }}>
        {title}
      </h2>
      <p className="mt-3 text-sm leading-6" style={{ color: MUTED }}>
        {intro}
      </p>
    </div>
  );
}

function Closed({ title, message, intro }: { title: string; message: ReactNode; intro?: string }) {
  return (
    <div>
      <Heading title={title} intro={intro ?? 'Invitation links work once and only for a limited time.'} />
      <div
        role="alert"
        className="rounded-lg border p-4 text-sm leading-6"
        style={{ color: PLUM, borderColor: PLUM, backgroundColor: 'var(--color-brand-50)' }}
      >
        {message}
      </div>
      <a
        href="/"
        className="mt-6 block w-full rounded-lg bg-brand-500 px-5 py-4 text-center text-sm font-bold tracking-wide text-white shadow-md transition hover:bg-brand-600"
      >
        GO TO SIGN IN
      </a>
      <p className="mt-8 text-center text-xs leading-6" style={{ color: 'var(--content, var(--gh-light-content))' }}>
        Secure access for authorised Greenhill Schools personnel.
      </p>
    </div>
  );
}

function Label({ htmlFor, children, required = false }: { htmlFor: string; children: ReactNode; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-sm font-semibold" style={{ color: NAVY }}>
      {children}
      {required && (
        <span className="ml-0.5" style={{ color: '#B42318' }} aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        autoComplete={autoComplete}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${inputClass} pr-16`}
        style={inputStyle}
      />
      <button
        type="button"
        onClick={() => setShow((current) => !current)}
        className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold"
        style={{ color: BLUE }}
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  );
}

function SetupForm({ token, invitation }: { token: string; invitation: PublicBoardInvitation }) {
  const existing = invitation.account_exists;
  const [fullName, setFullName] = useState(invitation.full_name);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!existing && !fullName.trim()) return setError('Enter your full name.');
    if (!password) return setError('Enter a password.');
    if (!existing && password !== confirm) return setError("The two passwords don't match.");
    if (!agreed) return setError('Confirm that you will keep this information confidential.');

    setSaving(true);
    try {
      const session = await boardInvitationsApi.accept(token, {
        full_name: fullName.trim(),
        phone: phone.trim(),
        password,
        password_confirm: existing ? password : confirm,
        confidentiality: true,
      });
      if (!session.authenticated) throw new Error('Your account is ready, but you could not be signed in. Sign in to continue.');
      // Open the app from the start so the signed-in session loads the Board workspace.
      window.location.assign('/');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your account could not be set up. Try again.');
      setSaving(false);
    }
  }

  return (
    <div>
      <Heading
        title={existing ? 'Sign in to accept' : 'Set up your account'}
        intro={
          existing
            ? 'You already have a Board account from an earlier invitation. Enter your password to add this request to it.'
            : "Create a password to open the request. You'll sign in with your email and this password next time."
        }
      />
      <form onSubmit={(event) => void submit(event)} className="space-y-5" noValidate>
        {!existing && (
          <div>
            <Label htmlFor="board-full-name" required>
              Full name
            </Label>
            <input
              id="board-full-name"
              autoComplete="name"
              required
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className={inputClass}
              style={inputStyle}
            />
          </div>
        )}

        <div>
          <Label htmlFor="board-email">Email address</Label>
          <div className="relative">
            <input
              id="board-email"
              type="email"
              autoComplete="username"
              readOnly
              aria-describedby="board-email-hint"
              value={invitation.email}
              className={`${inputClass} pr-11`}
              style={{ ...inputStyle, backgroundColor: '#F8FAFC', color: MUTED }}
            />
            <LuLock className="absolute right-4 top-1/2 -translate-y-1/2" size={15} style={{ color: MUTED }} aria-hidden="true" />
          </div>
          <p id="board-email-hint" className="mt-1.5 text-xs" style={{ color: 'var(--content, var(--gh-light-content))' }}>
            This is the address the invitation was sent to.
          </p>
        </div>

        {!existing && (
          <div>
            <Label htmlFor="board-phone">Phone number</Label>
            <input
              id="board-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="e.g. +256 7XX XXX XXX"
              className={inputClass}
              style={inputStyle}
            />
          </div>
        )}

        <div className={existing ? '' : 'grid gap-4 sm:grid-cols-2'}>
          <div>
            <Label htmlFor="board-password" required>
              Password
            </Label>
            <PasswordInput
              id="board-password"
              value={password}
              onChange={setPassword}
              autoComplete={existing ? 'current-password' : 'new-password'}
            />
          </div>
          {!existing && (
            <div>
              <Label htmlFor="board-password-confirm" required>
                Confirm password
              </Label>
              <PasswordInput
                id="board-password-confirm"
                value={confirm}
                onChange={setConfirm}
                autoComplete="new-password"
              />
            </div>
          )}
        </div>

        <label className="flex cursor-pointer items-start gap-3 text-sm leading-6" style={{ color: 'var(--content, var(--gh-light-content))' }}>
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => setAgreed(event.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="mt-1 grid size-[18px] shrink-0 place-items-center rounded border peer-focus-visible:ring-2"
            style={{
              borderColor: agreed ? NAVY : LINE,
              backgroundColor: agreed ? NAVY : '#FFFFFF',
              color: '#FFFFFF',
            }}
          >
            {agreed && <LuCheck size={12} />}
          </span>
          I will keep the information in this request confidential and declare any conflict of interest before I
          decide.
        </label>

        {error && (
          <div
            role="alert"
            className="rounded-lg border p-4 text-sm"
            style={{ color: PLUM, borderColor: PLUM, backgroundColor: 'var(--color-brand-50)' }}
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-brand-500 px-5 py-4 text-sm font-bold tracking-wide text-white shadow-md transition enabled:hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? 'Setting up…' : existing ? 'SIGN IN & OPEN REQUEST' : 'CREATE ACCOUNT & OPEN REQUEST'}
        </button>

        <div className="flex items-center gap-3 pt-1">
          <div className="h-px flex-1" style={{ backgroundColor: LINE }} />
          <span className="text-xs" style={{ color: 'var(--content, var(--gh-light-content))' }}>
            GREENHILL SCHOOLS
          </span>
          <div className="h-px flex-1" style={{ backgroundColor: LINE }} />
        </div>
      </form>

      {!existing && (
        <p className="mt-8 text-center text-xs" style={{ color: 'var(--content, var(--gh-light-content))' }}>
          Already have a Greenhill account?{' '}
          <a href="/" className="font-semibold underline" style={{ color: NAVY }}>
            Sign in instead
          </a>
        </p>
      )}
    </div>
  );
}
