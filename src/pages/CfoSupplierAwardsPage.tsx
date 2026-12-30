import { evaluatorLabel, recommendedQuote } from '../lib/procurement/awardReview.ts';
import { useEffect, useMemo, useState } from 'react';
import { LuEye, LuFileCheck2, LuCircleAlert } from 'react-icons/lu';
import { awardsApi, type AwardRecord } from '../api/procurement/awards.ts';
import { evaluationsApi, isDirectResponse, responsesReady, type BidEvaluationRecord, type ProcurementSolicitationRecord, type SupplierQuoteRecord } from '../api/procurement/evaluations.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { DataTable } from '../components/data/index.ts';
import { Badge, Button, Dialog, IconButton, Select, Textarea } from '../design-system/ui/index.ts';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { requestCode } from '../utils/recordCodes.ts';

type AwardReview = {
  evaluation: BidEvaluationRecord;
  solicitation: ProcurementSolicitationRecord;
  quote?: SupplierQuoteRecord;
  quotes: SupplierQuoteRecord[];
  award: AwardRecord | null;
};
type StatusFilter = 'all' | 'pending' | 'awarded';

function statusLabel(review: AwardReview) {
  if (review.award?.status === 'FINALIZED') return 'Awarded';
  if (review.evaluation.recommendation === 'reject') return 'Reject all recommended';
  if (review.evaluation.recommendation === 'rebid') return 'Rebid recommended';
  if (review.award?.budget_revision_status === 'PENDING') return 'Awaiting Finance';
  if (review.award?.budget_revision_status === 'REJECTED') return 'Amount rejected by Finance';
  return 'Awaiting CFO award';
}

export function CfoSupplierAwardsPage() {
  const [reviews, setReviews] = useState<AwardReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [selected, setSelected] = useState<AwardReview | null>(null);

  const [choice, setChoice] = useState('');
  const [nextDocument, setDocument] = useState<'PURCHASE_ORDER' | 'CONTRACT' | ''>('');
  const [reason, setReason] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const chosen = selected?.quotes.find(q => String(q.id) === choice);
  const draft = selected?.award?.status === 'DRAFT' && selected.award.winning_quote === chosen?.id ? selected.award : null;
  const needsReason = !draft && chosen?.id !== selected?.quote?.id;
  const canDecide = selected && ['award', 'review'].includes(selected.evaluation.recommendation) && selected.award?.status !== 'FINALIZED';

  async function load(signal?: AbortSignal) {
    try {
      const [evaluations, solicitations] = await Promise.all([
        evaluationsApi.listEvaluations(signal),
        evaluationsApi.listSolicitations(signal),
      ]);
      const candidates = solicitations.filter(doc => !isDirectResponse(doc) && responsesReady(doc)).flatMap(solicitation => {
        const soleDocument = solicitations.filter(doc => doc.requisition === solicitation.requisition).length === 1;
        const evaluation = evaluations.filter(item => item.requisition === solicitation.requisition &&
          (item.solicitation === solicitation.id || (!item.solicitation && soleDocument)))
          .sort((a, b) => b.id - a.id)[0];
        return evaluation ? [{ evaluation, solicitation }] : [];
      });
      const result = await Promise.all(candidates.map(async ({ evaluation, solicitation }): Promise<AwardReview> => {
        const [quotes, awards] = await Promise.all([
          evaluationsApi.listQuotes(solicitation.id, signal),
          awardsApi.list(solicitation.id, signal),
        ]);
        const quote = recommendedQuote(evaluation, quotes);
        const award = awards.find(item => item.status === 'FINALIZED') ??
          awards.find(item => item.status === 'DRAFT' && item.bid_evaluation === evaluation.id) ?? null;
        return { evaluation, solicitation, quotes, quote, award };
      }));
      if (!signal?.aborted) setReviews(result);
    } catch (reason) {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : 'Supplier recommendations could not be loaded.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    // This async API load owns the page's initial data and loading states.
    // eslint-disable-next-line react/set-state-in-effect
    void load(controller.signal);
    return () => controller.abort();
  }, []);

  const visible = useMemo(() => reviews.filter((item) =>
    filter === 'all' || (filter === 'pending' ? item.award?.status !== 'FINALIZED' : item.award?.status === 'FINALIZED'),
  ), [filter, reviews]);

  async function signOff(review: AwardReview) {
    if (!chosen || !canDecide || saving || (needsReason && !reason.trim())) return;
    setSaving(true);
    setDecisionError('');
    try {
      const award = draft ?? await awardsApi.create(review.solicitation.id, {
        winning_quote: chosen.id, bid_evaluation: review.evaluation.id,
        justification: reason.trim() || 'CFO approved the evaluated recommendation.',
      });
      const update = (record: AwardRecord) => {
        setReviews(current => current.map(item => item.evaluation.id === review.evaluation.id ? { ...item, award: record } : item));
        setSelected(current => current?.evaluation.id === review.evaluation.id ? { ...current, award: record } : current);
      };
      update(award);
      if (award.budget_revision_status === 'PENDING' || award.budget_revision_status === 'REJECTED') return;
      const finalized = await awardsApi.finalize(review.solicitation.id, award.id, nextDocument || undefined);
      update(finalized);
    } catch (reason) {
      setDecisionError(reason instanceof Error ? reason.message : 'The award could not be finalized.');
    } finally {
      setSaving(false);
    }
  }

  return <DashboardPageLayout eyebrow="Delivery & orders" title="Supplier awards" description="Review evaluations and decide competitive supplier awards." className="cfo-supplier-awards">
    {error && <div role="alert" className="flex items-start gap-2 rounded-card border border-danger-border bg-danger-bg p-3 text-sm text-danger-text"><LuCircleAlert aria-hidden="true" className="mt-0.5 shrink-0" />{error}</div>}
    <section className="overflow-hidden rounded-card border border-line bg-panel" aria-label="Supplier award recommendations">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line p-4 sm:p-5">
        <div><h2 className="m-0 text-lg font-bold">Award recommendations</h2><p className="mb-0 mt-1 text-sm text-muted">Officer and committee results by sourcing document.</p></div>
        <div className="flex items-center gap-3"><label className="text-sm font-medium" htmlFor="supplier-award-status">Status</label><Select id="supplier-award-status" aria-label="Filter by status" value={filter} onChange={(event) => setFilter(event.target.value as StatusFilter)} className="w-48">
          <option value="all">All recommendations</option><option value="pending">Awaiting decision</option><option value="awarded">Awarded</option>
        </Select></div>
      </div>
      <DataTable label="Supplier award recommendations" loading={loading} rows={visible} rowKey={(item) => item.evaluation.id}
        empty={{ title: error ? 'Recommendations could not be loaded' : filter === 'awarded' ? 'No awards finalized' : 'No supplier recommendations yet', description: 'Evaluator recommendations appear here after they are submitted.' }}
        columns={[
          { key: 'request', header: 'Request', cell: (item) => <><strong>{item.evaluation.requisition_title}</strong><span className="block text-xs text-muted">{requestCode(item.evaluation.requisition)} / {item.solicitation.reference}</span></> },
          { key: 'supplier', header: 'Recommended supplier', cell: (item) => item.quote?.supplier_name ?? 'No single supplier' },
          { key: 'value', header: 'Recommended value', cell: (item) => item.quote ? formatMoney(item.quote.amount, { currency: item.quote.currency }) : '—' },
          { key: 'department', header: 'Evaluator', cell: (item) => evaluatorLabel(item.evaluation) },
          { key: 'date', header: 'Recommended on', cell: (item) => formatDate(item.evaluation.evaluation_date) },
          { key: 'status', header: 'Status', cell: (item) => <Badge tone={item.award?.status === 'FINALIZED' ? 'success' : 'warning'} dot>{statusLabel(item)}</Badge> },
          { key: 'review', header: 'Review', cell: (item) => <IconButton icon={<LuEye />} aria-label={`Review ${item.evaluation.requisition_title}`} title="Review recommendation" size="sm" onClick={() => {
            setSelected(item);
            setDocument('');
            setChoice(String(item.award?.winning_quote ?? item.quote?.id ?? ''));
            setReason('');
            setDecisionError('');
          }} /> },
        ]} />
    </section>
    {selected && <Dialog open onClose={() => { if (!saving) setSelected(null); }} title={selected.award?.status === 'FINALIZED' ? 'Supplier award approved' : 'Review supplier recommendation'} description={selected.evaluation.requisition_title} size="lg" footer={<>
      {!canDecide
        ? <Button iconStart={<LuFileCheck2 />} onClick={() => setSelected(null)}>Done</Button>
        : <><Button variant="outline" disabled={saving} onClick={() => setSelected(null)}>Close</Button><Button iconStart={<LuFileCheck2 />} loading={saving} disabled={!chosen || (needsReason && !reason.trim()) || draft?.budget_revision_status === 'PENDING' || draft?.budget_revision_status === 'REJECTED'} onClick={() => void signOff(selected)}>Approve supplier award</Button></>}
    </>}>
      {decisionError && <p role="alert" className="text-danger-text">{decisionError}</p>}
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div><dt className="text-xs text-muted">Request</dt><dd className="mb-0 mt-1 font-semibold">{requestCode(selected.evaluation.requisition)}</dd></div>
        <div><dt className="text-xs text-muted">Recommended supplier</dt><dd className="mb-0 mt-1 font-semibold">{selected.quote?.supplier_name ?? 'No single supplier'}</dd></div>
        <div><dt className="text-xs text-muted">Quoted value</dt><dd className="mb-0 mt-1 font-semibold">{selected.quote ? formatMoney(selected.quote.amount, { currency: selected.quote.currency }) : 'Quotation could not be matched to this recommendation'}</dd></div>
        <div><dt className="text-xs text-muted">Evaluator</dt><dd className="mb-0 mt-1">{evaluatorLabel(selected.evaluation)}</dd></div>
        <div><dt className="text-xs text-muted">Evaluation date</dt><dd className="mb-0 mt-1">{formatDate(selected.evaluation.evaluation_date)}</dd></div>
        <div><dt className="text-xs text-muted">Evaluation score</dt><dd className="mb-0 mt-1">{selected.evaluation.recommendation === 'review' ? 'See individual results' : selected.evaluation.score}</dd></div>
        <div className="sm:col-span-2"><dt className="text-xs text-muted">Evaluation notes</dt><dd className="mb-0 mt-1 whitespace-pre-wrap text-sm">{selected.evaluation.notes || 'No notes provided.'}</dd></div>
        <div className="sm:col-span-2"><dt className="text-xs text-muted">Status</dt><dd className="mb-0 mt-1"><Badge tone={selected.award?.status === 'FINALIZED' ? 'success' : 'warning'} dot>{statusLabel(selected)}</Badge></dd></div>
        {selected.award?.status === 'FINALIZED' && <div className="sm:col-span-2">
          <dt className="font-bold">Awarded supplier</dt>
          <dd>{selected.quotes.find(q => q.id === selected.award?.winning_quote)?.supplier_name} - {selected.award.justification}</dd>
        </div>}
      </dl>
      {canDecide && <div className="mt-4 space-y-3">
        <label className="block text-sm font-semibold">Supplier to award
          <Select value={choice} disabled={saving} onChange={event => { setChoice(event.target.value); setReason(''); setDecisionError(''); }}>
            <option value="">Choose a supplier</option>
            {selected.quotes.map(q => <option key={q.id} value={q.id}>{q.supplier_name} - {formatMoney(q.amount, { currency: q.currency })}</option>)}
          </Select>
        </label>
        <label className="block text-sm font-semibold">Next document
          <Select value={nextDocument} disabled={saving} onChange={event => setDocument(event.target.value as typeof nextDocument)}>
            <option value="">Use request default</option>
            <option value="PURCHASE_ORDER">Purchase order</option>
            <option value="CONTRACT">Contract</option>
          </Select>
        </label>
        {draft ? <p>{draft.justification}</p> : <label className="block text-sm font-semibold">
          {needsReason ? 'Reason for your selection (required)' : 'Decision notes (optional)'}
          <Textarea value={reason} onChange={event => setReason(event.target.value)} />
        </label>}
        <p className="text-sm text-muted">Finalizing the award notifies suppliers and procurement.</p>
      </div>}
    </Dialog>}
  </DashboardPageLayout>;
}
