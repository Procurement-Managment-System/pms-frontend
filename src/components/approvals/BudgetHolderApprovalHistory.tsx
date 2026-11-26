import { useEffect, useState } from 'react';
import { requisitionsApi, type RequisitionApprovalHistory } from '../../api/requisitions/requisitions.ts';
import { DecisionHistoryTable } from '../approvals/DecisionHistoryTable.tsx';

export function BudgetHolderApprovalHistory({ requestId }: { requestId: number }) {
  const [requested, setRequested] = useState(false);
  const [revision, setRevision] = useState(0);
  const [history, setHistory] = useState<RequisitionApprovalHistory | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!requested) return;
    const controller = new AbortController();
    void requisitionsApi.approvalHistory(requestId, controller.signal).then((result) => {
      if (!controller.signal.aborted) setHistory(result);
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Approval history could not be loaded.');
    });
    return () => controller.abort();
  }, [requestId, requested, revision]);

  return (
    <section className="frr-detail-section">
      <header>
        <h3>Approval history</h3>
        {!requested && <button type="button" className="text-button" onClick={() => setRequested(true)}>View approval history</button>}
      </header>
      {requested && <DecisionHistoryTable label="Approval history" showRequest={false}
        loading={!history && !error} error={error}
        onRetry={() => { setError(''); setRevision((value) => value + 1); }}
        rows={(history?.history ?? []).map((entry) => ({
          key: String(entry.id),
          requestId,
          requestTitle: history?.title ?? '',
          stage: entry.stage,
          decision: entry.action,
          reviewer: entry.approver,
          comment: entry.details,
          at: entry.timestamp,
          board: false,
        }))}
      />}
    </section>
  );
}
