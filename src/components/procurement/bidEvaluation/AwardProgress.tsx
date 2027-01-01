import { useEffect, useState } from 'react';
import { awardsApi, type AwardRecord } from '../../../api/procurement/awards.ts';
import type { BidEvaluationRecord, ProcurementSolicitationRecord, SupplierQuoteRecord } from '../../../api/procurement/evaluations.ts';
import { evaluatorLabel, recommendedQuote } from '../../../lib/procurement/awardReview.ts';
import { Button } from '../../../design-system/ui/index.ts';

export function AwardProgress({ solicitation, evaluation, quotes, onCreatePurchaseOrder, onPrepareContract }: {
  solicitation: ProcurementSolicitationRecord;
  evaluation?: BidEvaluationRecord;
  quotes: SupplierQuoteRecord[];
  onCreatePurchaseOrder?: (id: number) => void;
  onPrepareContract?: (id: number) => void;
}) {
  const [records, setRecords] = useState<AwardRecord[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    awardsApi.list(solicitation.id, controller.signal).then(items => {
      if (!controller.signal.aborted) setRecords(items);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [solicitation.id]);
  const final = records?.find(item => item.status === 'FINALIZED');
  const winner = quotes.find(q => q.id === final?.winning_quote);
  const recommendation = evaluation && recommendedQuote(evaluation, quotes);
  const status = failed ? 'Could not load the award. Refresh to retry.' : !records ? 'Checking award status...'
    : final ? 'Awarded' : !evaluation ? 'Evaluation in progress'
    : records.some(item => item.budget_revision_status === 'PENDING') ? 'Awaiting Finance: the chosen quote is above the approved amount'
    : ['award', 'review'].includes(evaluation.recommendation) ? 'Awaiting CFO award' : 'Recommendation sent to CFO';
  return <section className="space-y-3 rounded-card border border-line bg-panel p-5">
    <h2 className="text-base font-bold" role="status">{status}</h2>
    {evaluation && <>
      <p>{evaluatorLabel(evaluation)}</p>
      {recommendation && <p>Recommended supplier: {recommendation.supplier_name}</p>}
      <p className="whitespace-pre-wrap text-sm text-muted">{evaluation.notes}</p>
    </>}
    {final && <>
      <p>Awarded to <strong>{winner?.supplier_name ?? final.winning_quote_reference}</strong> by {final.finalized_by_name || 'CFO'}</p>
      <p>{final.justification}</p>
      {final.next_document === 'CONTRACT' && onPrepareContract && <Button onClick={() => onPrepareContract(solicitation.requisition)}>Prepare contract</Button>}
      {final.next_document === 'PURCHASE_ORDER' && onCreatePurchaseOrder && <Button onClick={() => onCreatePurchaseOrder(solicitation.requisition)}>Create purchase order</Button>}
    </>}
  </section>;
}
