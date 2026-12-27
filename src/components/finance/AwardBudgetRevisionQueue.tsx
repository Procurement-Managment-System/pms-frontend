import { useEffect, useState } from 'react';
import { awardsApi, type AwardRecord } from '../../api/procurement/awards.ts';
import { formatMoney } from '../../lib/format/index.ts';
import '../../styles/budget-holder/item-budgets.css';

/**
 * Awards above the approved amount (UAT 22 Dec). A supplier may quote above
 * the estimate; Finance approves the higher amount, or rejects it with a
 * reason, before Procurement can finalize the award.
 */
export function AwardBudgetRevisionQueue() {
  const [awards, setAwards] = useState<AwardRecord[]>([]);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void awardsApi.budgetRevisions(controller.signal)
      .then((value) => { if (!controller.signal.aborted) setAwards(value); })
      .catch(() => { if (!controller.signal.aborted) setError('Could not load awards above the approved amount.'); });
    return () => controller.abort();
  }, [revision]);

  async function decide(award: AwardRecord, decision: 'approve' | 'reject') {
    const note = (notes[award.id] || '').trim();
    if (decision === 'reject' && !note) {
      setError('Give a reason before rejecting the higher amount.');
      return;
    }
    setBusy(award.id); setError(''); setNotice('');
    try {
      await awardsApi.decideBudgetRevision(award.solicitation, award.id, decision, note);
      setNotice(decision === 'approve'
        ? `${award.reference}: higher amount approved. Procurement can finalize the award.`
        : `${award.reference}: higher amount rejected. Procurement has been told why.`);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not record the decision.');
    } finally {
      setBusy(null);
    }
  }

  if (!awards.length && !error && !notice) return null;
  return (
    <section className="item-budgets" aria-label="Awards above the approved amount">
      <header>
        <h2>Awards above the approved amount</h2>
        <button type="button" onClick={() => { setError(''); setNotice(''); setRevision((value) => value + 1); }}>Refresh</button>
      </header>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {awards.length > 0 && <div className="item-budget-scroll"><table>
        <thead><tr><th>Award</th><th>Supplier</th><th>Approved</th><th>Award amount</th><th>Reason (needed to reject)</th><th>Decision</th></tr></thead>
        <tbody>{awards.map((award) => (
          <tr key={award.id}>
            <td><strong>{award.reference}</strong><small>REQ-{String(award.requisition).padStart(4, '0')} · {award.requisition_title}</small></td>
            <td>{award.supplier_name}</td>
            <td>{formatMoney(award.approved_amount)}</td>
            <td><strong>{formatMoney(award.budget_revision_amount)}</strong></td>
            <td><input aria-label={`Reason for ${award.reference}`} value={notes[award.id] || ''}
              onChange={(event) => setNotes((current) => ({ ...current, [award.id]: event.target.value }))} /></td>
            <td>
              <button type="button" disabled={busy !== null} onClick={() => void decide(award, 'approve')}>{busy === award.id ? 'Saving…' : 'Approve amount'}</button>{' '}
              <button type="button" disabled={busy !== null} onClick={() => void decide(award, 'reject')}>Reject</button>
            </td>
          </tr>
        ))}</tbody>
      </table></div>}
    </section>
  );
}
