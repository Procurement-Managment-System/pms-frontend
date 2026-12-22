import { useState, type FormEvent } from 'react';
import { request } from '../api/client.ts';

const fieldClass = 'w-full rounded-lg border px-4 py-3.5 text-sm outline-none transition focus:ring-2';
const fieldStyle = { borderColor: '#D3D4D6', color: '#203468', backgroundColor: '#FFFFFF' };
const labelClass = 'mb-2 block text-sm font-semibold';
const submitClass =
  'w-full rounded-lg bg-brand-500 px-5 py-4 text-sm font-bold tracking-wide text-white shadow-md transition enabled:hover:bg-brand-600 enabled:active:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60';

/**
 * A supplier chooses a new password with a code emailed to them. Only supplier
 * accounts get a code; GreenHill staff use GreenHill Auth.
 */
export function SupplierPasswordReset({
  initialEmail = '',
  onDone,
  onCancel,
}: {
  initialEmail?: string;
  /** Called with the email once the password has changed. */
  onDone: (email: string) => void;
  onCancel: () => void;
}) {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(initialEmail.includes('@') ? initialEmail : '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function sendCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    return run(async () => {
      const result = await request<{ detail: string }>('/api/suppliers/password-reset/request-code/', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setNotice(result.detail);
      setStep('code');
    });
  }

  function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== passwordConfirm) {
      setError('Passwords do not match.');
      return;
    }
    return run(async () => {
      await request('/api/suppliers/password-reset/confirm/', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), code: code.trim(), password, password_confirm: passwordConfirm }),
      });
      onDone(email.trim());
    });
  }

  return (
    <section aria-label="Reset your supplier password" className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold" style={{ color: '#203468' }}>Reset your password</h3>
        <p className="mt-1 text-sm" style={{ color: 'var(--content, var(--gh-light-content))' }}>
          For supplier accounts. Greenhill staff sign in through GreenHill Auth.
        </p>
      </div>
      {error && (
        <div role="alert" className="rounded-lg border border-sign-in-alert bg-sign-in-alert-bg p-4 text-sm text-sign-in-alert">
          {error}
        </div>
      )}
      {notice && step === 'code' && (
        <p role="status" className="rounded-lg bg-surface p-4 text-sm text-sign-in-ink">{notice}</p>
      )}
      {step === 'email' ? (
        <form onSubmit={sendCode} className="space-y-6">
          <div>
            <label htmlFor="reset-email" className={labelClass} style={{ color: '#203468' }}>Supplier email address</label>
            <input id="reset-email" type="email" autoComplete="email" required value={email}
              onChange={(event) => setEmail(event.target.value)} placeholder="The email you registered with"
              className={fieldClass} style={fieldStyle} />
          </div>
          <button type="submit" disabled={busy} className={submitClass}>{busy ? 'Sending…' : 'Send reset code'}</button>
        </form>
      ) : (
        <form onSubmit={resetPassword} className="space-y-6">
          <div>
            <label htmlFor="reset-code" className={labelClass} style={{ color: '#203468' }}>6-digit code</label>
            <input id="reset-code" inputMode="numeric" autoComplete="one-time-code" required pattern="\d{6}" maxLength={6}
              value={code} onChange={(event) => setCode(event.target.value)} className={fieldClass} style={fieldStyle} />
          </div>
          <div>
            <label htmlFor="reset-password" className={labelClass} style={{ color: '#203468' }}>New password</label>
            <input id="reset-password" type="password" autoComplete="new-password" required value={password}
              onChange={(event) => setPassword(event.target.value)} className={fieldClass} style={fieldStyle} />
          </div>
          <div>
            <label htmlFor="reset-password-confirm" className={labelClass} style={{ color: '#203468' }}>Confirm new password</label>
            <input id="reset-password-confirm" type="password" autoComplete="new-password" required value={passwordConfirm}
              onChange={(event) => setPasswordConfirm(event.target.value)} className={fieldClass} style={fieldStyle} />
          </div>
          <button type="submit" disabled={busy} className={submitClass}>{busy ? 'Saving…' : 'Set new password'}</button>
          <button type="button" disabled={busy} onClick={() => void sendCode()} className="text-sm font-semibold underline"
            style={{ color: '#2AA4DD' }}>
            Send a new code
          </button>
        </form>
      )}
      <button type="button" onClick={onCancel} className="text-sm font-semibold" style={{ color: '#2AA4DD' }}>
        Back to sign in
      </button>
    </section>
  );
}
