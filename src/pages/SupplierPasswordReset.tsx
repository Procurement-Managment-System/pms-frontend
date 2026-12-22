import { useState, type FormEvent } from 'react';
import { request } from '../api/client.ts';
import { Button, Input } from '../design-system/index.ts';

const labelClass = 'mb-2 block text-sm font-semibold text-sign-in-ink';
const linkClass = 'text-sm font-semibold text-accent underline-offset-2 hover:underline disabled:opacity-60';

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
        <h3 className="text-lg font-semibold text-sign-in-ink">Reset your password</h3>
        <p className="mt-1 text-sm text-muted">For supplier accounts. Greenhill staff sign in through GreenHill Auth.</p>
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
            <label htmlFor="reset-email" className={labelClass}>Supplier email address</label>
            <Input id="reset-email" type="email" autoComplete="email" required value={email}
              onChange={(event) => setEmail(event.target.value)} placeholder="The email you registered with" />
          </div>
          <Button type="submit" fullWidth disabled={busy}>{busy ? 'Sending…' : 'Send reset code'}</Button>
        </form>
      ) : (
        <form onSubmit={resetPassword} className="space-y-6">
          <div>
            <label htmlFor="reset-code" className={labelClass}>6-digit code</label>
            <Input id="reset-code" inputMode="numeric" autoComplete="one-time-code" required pattern="\d{6}" maxLength={6}
              value={code} onChange={(event) => setCode(event.target.value)} />
          </div>
          <div>
            <label htmlFor="reset-password" className={labelClass}>New password</label>
            <Input id="reset-password" type="password" autoComplete="new-password" required value={password}
              onChange={(event) => setPassword(event.target.value)} />
          </div>
          <div>
            <label htmlFor="reset-password-confirm" className={labelClass}>Confirm new password</label>
            <Input id="reset-password-confirm" type="password" autoComplete="new-password" required value={passwordConfirm}
              onChange={(event) => setPasswordConfirm(event.target.value)} />
          </div>
          <Button type="submit" fullWidth disabled={busy}>{busy ? 'Saving…' : 'Set new password'}</Button>
          <button type="button" disabled={busy} onClick={() => void sendCode()} className={linkClass}>
            Send a new code
          </button>
        </form>
      )}
      <button type="button" onClick={onCancel} className={linkClass}>
        Back to sign in
      </button>
    </section>
  );
}
