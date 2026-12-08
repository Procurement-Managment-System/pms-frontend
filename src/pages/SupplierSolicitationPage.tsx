import { useRequestResult } from '../hooks/useRequestResult.ts';
import { useCallback, useState } from 'react';
import {
  supplierInvitationApi,
  type SupplierInvitation,
} from '../api/procurement/solicitations.ts';
import { SourcingDocumentLots } from './procurement/CompetitiveSourcingWorkspace.tsx';
import { sourcingLabels } from './procurement/sourcingLabels.ts';

function parseSupplierInvitation(value: unknown): SupplierInvitation {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('We couldn’t load this invitation because its details were incomplete.');
  }
  const invitation = value as Partial<SupplierInvitation>;
  if (
    typeof invitation.title !== 'string' ||
    typeof invitation.reference !== 'string' ||
    !Array.isArray(invitation.lots) ||
    !invitation.lots.every((lot) => lot && Array.isArray(lot.attachments))
  ) {
    throw new Error('We couldn’t load this invitation because its details were incomplete.');
  }
  return invitation as SupplierInvitation;
}

export function SupplierSolicitationPage({ token }: { token: string }) {
  const [submitted, setSubmitted] = useState<{ token: string; item: SupplierInvitation }>();
  const [actionError, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState('');
  const [response, setResponse] = useState('');
  const [revision, setRevision] = useState(0);
  const [dark, setDark] = useState(() => localStorage.getItem('greenhill.pms.theme') === 'dark');
  const loadInvitation = useCallback((signal: AbortSignal) =>
    supplierInvitationApi.get(token, signal).then(parseSupplierInvitation), [token]);
  const { data: invitation, loading, error: loadError } = useRequestResult(
    loadInvitation, 'This invitation could not be loaded.', true, revision, false,
  );
  const item = submitted?.token === token ? submitted.item : invitation;
  const error = actionError || loadError;
  const fail = (reason: unknown) =>
    setError(reason instanceof Error ? reason.message : 'The request could not be completed.');
  return (
    <div className="supplier-invitation-page" data-theme={dark ? 'dark' : 'light'}>
      <main className="sourcing-workspace">
        <header>
          <div>
            <strong>GreenHill Procurement</strong>
            <h1>{item ? sourcingLabels[item.kind] : 'Supplier invitation'}</h1>
          </div>
          <button type="button" onClick={() => setDark((v) => !v)}>
            {dark ? 'Light mode' : 'Dark mode'}
          </button>
        </header>
        {loading && <p role="status">Loading your private invitation…</p>}
        {error && (
          <p role="alert" className="sourcing-error">
            {error}
            <button type="button" onClick={() => { setError(''); setRevision((v) => v + 1); }}>
              Retry
            </button>
          </p>
        )}
        {item && (
          <>
            <section>
              <header>
                <div>
                  <h2>{item.title}</h2>
                  <p>
                    {item.reference} · {item.effective_status}
                  </p>
                  <p>
                    Closes{' '}
                    {new Date(item.closing_at).toLocaleString('en-GB', {
                      timeZone: 'Africa/Kampala',
                    })}{' '}
                    EAT
                  </p>
                </div>
                <div className="sourcing-actions">
                  {(['pdf', 'docx'] as const).map((format) => (
                    <button
                      type="button"
                      key={format}
                      onClick={() =>
                        void supplierInvitationApi
                          .download(token, item.reference, format)
                          .catch(fail)
                      }
                    >
                      Download {format === 'pdf' ? 'PDF' : 'Word'}
                    </button>
                  ))}
                </div>
              </header>
              <p className="sourcing-preserve">{item.instructions}</p>
              <SourcingDocumentLots lots={item.lots} />
              {item.lots
                .flatMap((l) => l.attachments)
                .map((a) => (
                  <button
                    type="button"
                    key={a.id}
                    onClick={() =>
                      void supplierInvitationApi.attachment(token, a.id, a.name).catch(fail)
                    }
                  >
                    Download {a.name}
                  </button>
                ))}
            </section>
            {item.response_submitted ? (
              <p role="status" className="sourcing-notice">
                Your response has been received. Thank you. This invitation accepts one response.
              </p>
            ) : item.effective_status === 'CLOSED' ? (
              <p role="status" className="sourcing-notice">
                The submission deadline has passed. This invitation no longer accepts responses.
              </p>
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  setBusy(true);
                  setError('');
                  void supplierInvitationApi
                    .respond(token, amount, response)
                    .then(() =>
                      setSubmitted({ token, item: { ...item, response_submitted: true } }),
                    )
                    .catch(fail)
                    .finally(() => setBusy(false));
                }}
              >
                <h2>Submit your response</h2>
                <label>
                  Total quotation amount (UGX)
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <label>
                  Quotation details, delivery timeframe and terms
                  <textarea
                    required
                    rows={6}
                    value={response}
                    onChange={(e) => setResponse(e.target.value)}
                    placeholder="Identify the lots included, item prices, taxes, delivery timeframe and validity of your quotation."
                  />
                </label>
                <p>
                  Your response is private. Procurement can open responses only after the closing
                  time{item.opening_at ? ' and the stated tender opening time' : ''}.
                </p>
                <button type="submit" className="primary-button" disabled={busy}>
                  {busy ? 'Submitting…' : 'Submit response'}
                </button>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
