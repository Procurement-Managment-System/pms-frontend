import { useEffect, useState } from 'react';
import { awardsApi, type AwardRecord } from '../../api/procurement/awards.ts';
import { formatMoney } from '../../lib/format/index.ts';
import { LuRefreshCw } from 'react-icons/lu';
import { Badge, Button, Card, Input } from '../../design-system/index.ts';

/**
 * Awards above the approved amount (UAT 22 Dec). A supplier may quote above
 * the estimate; Finance approves the higher amount, or rejects it with a
 * reason, before the CFO can finalize the award.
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

  function refresh() {
    setError(''); setNotice(''); setRevision((value) => value + 1);
  }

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
        ? `${award.reference}: higher amount approved. The CFO can now finalize the award.`
        : `${award.reference}: higher amount rejected. The CFO will need to choose another supplier.`);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not record the decision.');
    } finally {
      setBusy(null);
    }
  }

  if (!awards.length && !error && !notice) return null;
  return (
    <Card as="section" padding="sm" className="mb-5" aria-label="Awards above the approved amount">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="m-0 flex items-center gap-2 text-lg font-semibold">
            Awards above the approved amount
            {awards.length > 0 && <Badge tone="warning">{awards.length}</Badge>}
          </h2>
          <p className="m-0 mt-1 text-sm text-muted">
            Suppliers quoted above the estimate. Approve the higher amount, or reject it with a reason, before the CFO finalizes the award.
          </p>
        </div>
        <Button size="sm" variant="outline" iconStart={<LuRefreshCw aria-hidden="true" />} disabled={busy !== null} onClick={refresh}>
          Refresh
        </Button>
      </div>
      {error && <p role="alert" className="m-0 mt-2 text-sm text-danger-text">{error}</p>}
      {notice && <p role="status" className="m-0 mt-2 text-sm text-success-text">{notice}</p>}
      {awards.length > 0 && (
        <ul className="m-0 mt-3 grid list-none gap-2 p-0">
          {awards.map((award) => (
            <li key={award.id} className="grid gap-3 rounded-lg border border-line p-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.6fr)] lg:items-center">
              <div className="min-w-0">
                <strong className="block truncate">{award.reference} · {award.supplier_name}</strong>
                <span className="block truncate text-sm text-muted">
                  REQ-{String(award.requisition).padStart(4, '0')} · {award.requisition_title}
                </span>
              </div>
              <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-0.5 text-sm">
                <dt className="text-muted">Approved</dt><dd className="m-0 text-right tabular-nums">{formatMoney(award.approved_amount)}</dd>
                <dt className="text-muted">Award</dt><dd className="m-0 text-right font-semibold tabular-nums">{formatMoney(award.budget_revision_amount)}</dd>
              </dl>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  size="sm"
                  className="w-full sm:w-auto sm:min-w-48 sm:flex-1"
                  placeholder="Reason (needed to reject)"
                  aria-label={`Reason for ${award.reference}`}
                  value={notes[award.id] || ''}
                  onChange={(event) => setNotes((current) => ({ ...current, [award.id]: event.target.value }))}
                />
                <Button size="sm" disabled={busy !== null} onClick={() => void decide(award, 'approve')}>
                  {busy === award.id ? 'Saving…' : 'Approve amount'}
                </Button>
                <Button size="sm" variant="danger" disabled={busy !== null} onClick={() => void decide(award, 'reject')}>
                  Reject
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
