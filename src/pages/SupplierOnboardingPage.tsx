import { useRef, useState, type FormEvent } from 'react';
import { ApiError, requestWithoutAuth } from '../api/client.ts';

const fields = [
  { name: 'name', label: 'Company name', required: true },
  { name: 'email', label: 'Email', type: 'email', required: true },
  { name: 'contact_person', label: 'Contact person', required: true },
  { name: 'phone', label: 'Phone', type: 'tel', required: true },
  { name: 'registration_number', label: 'Registration number' },
  { name: 'tax_id', label: 'Tax identification number' },
  { name: 'address', label: 'Address' },
  { name: 'password', label: 'Password', type: 'password', required: true },
  { name: 'password_confirm', label: 'Confirm password', type: 'password', required: true },
];

export function SupplierOnboarding() {
  const submitting = useRef(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    submitting.current = true;
    setBusy(true);
    setError('');
    setFieldErrors({});
    try {
      await requestWithoutAuth('/api/suppliers/register/', { method: 'POST', body: JSON.stringify(body) });
      setSaved(true);
    } catch (reason) {
      if (reason instanceof ApiError) setFieldErrors(reason.fieldErrors);
      setError(reason instanceof Error ? reason.message : 'Unable to submit your profile.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <main className="auth-page dark uniform-page">
    <section className="card auth-card">
      <h1>Register as a supplier</h1>
      {error && <p role="alert" className="api-error">{error}</p>}
      {saved ? <p role="status">We will review your details. You can take part in requests once you are approved.</p> : (
        <form onSubmit={register}>
          {fields.map(({ name, label, type, required }) => <label className="min-w-0" key={name}>
            {label}
            <input name={name} type={type ?? 'text'} required={required} disabled={busy}
              autoComplete={type === 'password' ? 'new-password' : undefined}
              aria-invalid={Boolean(fieldErrors[name]?.length)} aria-describedby={fieldErrors[name]?.length ? `${name}-error` : undefined} />
            {fieldErrors[name]?.length ? <small id={`${name}-error`} className="api-error">{fieldErrors[name].join(' ')}</small> : null}
          </label>)}
          <button className="primary-button min-h-10" disabled={busy}>{busy ? 'Submitting…' : 'Submit registration'}</button>
        </form>
      )}
    </section>
  </main>;
}
