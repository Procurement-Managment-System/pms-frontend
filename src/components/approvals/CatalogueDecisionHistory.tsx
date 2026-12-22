import { useState } from 'react';
import { Badge, Button, Card, Select } from '../../design-system/index.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { formatDateTime } from '../../lib/format/index.ts';
import { RequestDrawer } from './CatalogueDecisionQueue.tsx';

export const CATALOGUE_DECISION_HISTORY_PATH = '/api/requisitions/catalogue-workflow/decisions/';

export interface CatalogueDecisionHistoryEntry {
  id: number;
  requisition: number;
  title: string;
  request_status: string;
  decision: 'approved' | 'returned' | 'rejected';
  stage: 'review' | 'approval' | 'higher_approval';
  detail: string;
  procurement_class: string;
  reason: string;
  decided_at: string;
}

const reference = (id: number) => `REQ-${String(id).padStart(4, '0')}`;
const stageLabel = (entry: CatalogueDecisionHistoryEntry) =>
  entry.stage === 'review'
    ? `Review${entry.detail ? ` · ${entry.detail}` : ''}`
    : entry.stage === 'higher_approval'
      ? `Higher approval${entry.detail ? ` · ${entry.detail}` : ''}`
      : 'School/shop approval';
const decisionLabel = { approved: 'Approved', returned: 'Sent back', rejected: 'Rejected' } as const;

/** Every catalogue review and approval the signed-in person has decided. */
export function CatalogueDecisionHistory() {
  const { records, loading, error, reload } =
    useApiCollection<CatalogueDecisionHistoryEntry>(CATALOGUE_DECISION_HISTORY_PATH);
  const [decision, setDecision] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);
  const shown = records.filter((entry) => !decision || entry.decision === decision);

  return (
    <Card as="section" padding="sm" className="mb-5" aria-label="Your decisions">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 flex items-center gap-2 text-lg font-semibold">
            Your decisions
            {records.length > 0 && <Badge>{records.length}</Badge>}
          </h2>
          <p className="m-0 mt-1 text-sm text-muted">Requisitions you have reviewed or approved, newest first.</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          Show
          <Select aria-label="Filter your decisions" value={decision} onChange={(event) => setDecision(event.target.value)}>
            <option value="">All decisions</option>
            <option value="approved">Approved</option>
            <option value="returned">Sent back</option>
            <option value="rejected">Rejected</option>
          </Select>
        </label>
      </div>
      {loading && <p role="status" className="m-0 mt-3 text-sm text-muted">Loading your decisions…</p>}
      {error && (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-danger-text">
          {error}
          <Button size="sm" variant="outline" onClick={reload}>Try again</Button>
        </div>
      )}
      {!loading && !error && !shown.length && (
        <p className="m-0 mt-3 text-sm text-muted">
          {records.length ? 'No decisions match this filter.' : 'You have not decided any requisitions yet.'}
        </p>
      )}
      {shown.length > 0 && (
        <ul className="m-0 mt-3 grid list-none gap-2 p-0">
          {shown.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-3">
              <div className="min-w-0">
                <strong>{reference(entry.requisition)} · {entry.title || 'Untitled request'}</strong>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                  <Badge>{decisionLabel[entry.decision]}</Badge>
                  <span>{stageLabel(entry)}</span>
                  <span>· {formatDateTime(entry.decided_at)}</span>
                </div>
                {entry.reason && <p className="m-0 mt-1 whitespace-pre-wrap text-sm">{entry.reason}</p>}
              </div>
              <Button size="sm" variant="outline" aria-label={`View ${reference(entry.requisition)}`} onClick={() => setOpenId(entry.requisition)}>
                View
              </Button>
            </li>
          ))}
        </ul>
      )}
      {openId !== null && <RequestDrawer key={openId} id={openId} onClose={() => setOpenId(null)} onChanged={reload} />}
    </Card>
  );
}
