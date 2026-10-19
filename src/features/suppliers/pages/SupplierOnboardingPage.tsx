import { useEffect, useState } from 'react';
import { request } from '../../../api/client';
export function SupplierOnboarding() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    request('/api/frontend/session/', { signal: controller.signal })
      .then(() => {
        if (!controller.signal.aborted) setReady(true);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to connect.');
      });
    return () => controller.abort();
  }, []);
  return (
    <main className="auth-page dark uniform-page">
      <section className="card auth-card">
        <h1>Supplier onboarding</h1>
        {error && (
          <p role="alert" className="api-error">
            {error}
          </p>
        )}
        {saved ? (
          <p role="status">Your supplier profile has been submitted for review.</p>
        ) : (
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              setBusy(true);
              setError('');
              try {
                await request('/api/frontend/supplier-onboarding/', {
                  method: 'POST',
                  body: new FormData(event.currentTarget),
                });
                setSaved(true);
              } catch (reason) {
                setError(
                  reason instanceof Error ? reason.message : 'Unable to submit your profile.',
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {[
              ['email', 'Email'],
              ['code', 'Verification code'],
              ['name', 'Company name'],
              ['contactPerson', 'Contact person'],
              ['phone', 'Phone'],
              ['address', 'Address'],
              ['registration', 'Registration number'],
              ['taxId', 'Tax identification number'],
            ].map(([name, label]) => (
              <label key={name}>
                {label}
                <input
                  name={name}
                  type={name === 'email' ? 'email' : 'text'}
                  required={['email', 'code', 'name'].includes(name)}
                />
              </label>
            ))}
            <label>
              Qualification document (optional)
              <input name="document" type="file" accept=".pdf,.png,.jpg,.jpeg" />
            </label>
            <button className="primary-button" disabled={!ready || busy}>
              {busy ? 'Submitting…' : 'Submit profile'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
