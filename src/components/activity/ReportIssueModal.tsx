import { useState, type FormEvent } from 'react';
import { request } from '../../api/client.ts';
import type { SupportMessage } from '../../utils/supportUtils.ts';
import { SearchableSelect } from '../../design-system/ui/index.ts';

export function ReportIssueModal({
  campuses,
  available = true,
  onClose,
  onSubmitted,
}: {
  campuses: string[];
  available?: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!available) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      await request<SupportMessage>('/api/frontend/support-tickets/', {
        method: 'POST',
        body: JSON.stringify({
          title: String(data.title),
          message: String(data.message),
          category: String(data.category),
          campus: String(data.campus),
        }),
      });
      onSubmitted();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not submit your issue. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section
        className="item-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ticket-create-title"
      >
        <h2 id="ticket-create-title">Report an issue</h2>
        {error && <p role="alert" className="api-error">{error}</p>}
        {!available ? <>
          <p>Online support requests are unavailable. Contact your administrator for help.</p>
          <button className="secondary-button min-h-10" type="button" onClick={onClose}>Close</button>
        </> : <form className="api-record-form" onSubmit={submit}>
          <label>
            Title
            <input name="title" required maxLength={150} />
          </label>
          <label>
            Category
            <SearchableSelect name="category">
              {['General', 'Access', 'Procurement', 'Approvals', 'Suppliers', 'Notifications'].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </SearchableSelect>
          </label>
          <label>
            Campus
            <SearchableSelect name="campus">
              <option value="">Unassigned</option>
              {campuses.map((value) => <option key={value}>{value}</option>)}
            </SearchableSelect>
          </label>
          <label>
            Issue
            <textarea name="message" required />
          </label>
          <div className="dialog-actions">
            <button type="button" className="secondary-button" onClick={onClose}>
              Cancel
            </button>
            <button className="primary-button" disabled={busy}>
              {busy ? 'Submitting…' : 'Submit issue'}
            </button>
          </div>
        </form>}
      </section>
    </div>
  );
}
