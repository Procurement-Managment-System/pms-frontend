import { useEffect, useState } from 'react';
import { committeeApi, type CommitteeCriteriaPayload } from '../../../api/procurement/committee.ts';
import { evaluationWeight } from '../../../lib/procurement/evaluationWeight.ts';

export function CriteriaSummary({ criteria, assignedId }: { criteria: CommitteeCriteriaPayload; assignedId?: number }) {
  // An existing committee may have been assigned before the current standards.
  const [saved, setSaved] = useState<CommitteeCriteriaPayload | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!assignedId) return;
    const controller = new AbortController();
    committeeApi.get(assignedId, controller.signal).then((overview) => {
      if (controller.signal.aborted) return;
      if (overview.criteria.length) setSaved(overview);
      else setFailed(true);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [assignedId]);

  const active = assignedId ? saved : criteria;
  return <section aria-label="Evaluation criteria" className="rounded-card border border-line bg-panel px-5 py-4">
    <h2 className="m-0 text-sm font-bold">Evaluation criteria</h2>
    {active ? <dl className="mb-0 mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {active.criteria.map((item, index) => {
        const group = item.section === 'technical' ? active.technical_weight : active.commercial_weight;
        return <div key={index} className="flex items-center justify-between gap-2 rounded-control bg-surface px-3 py-2 text-sm">
          <dt>{item.name}</dt>
          <dd className="m-0 font-bold tabular-nums text-accent-ink">{evaluationWeight(group, item.weight)}%</dd>
        </div>;
      })}
    </dl> : <p role="status">{failed ? 'Could not load the committee criteria. Refresh to retry.' : 'Loading committee criteria...'}</p>}
  </section>;
}
