import { useEffect, useMemo, useState } from 'react';
import { LuEye, LuFileCheck2, LuCircleAlert } from 'react-icons/lu';
import { awardsApi, type AwardRecord } from '../api/procurement/awards.ts';
import { evaluationsApi, type BidEvaluationRecord, type ProcurementSolicitationRecord, type SupplierQuoteRecord } from '../api/procurement/evaluations.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { DataTable } from '../components/data/index.ts';
import { Badge, Button, Dialog, IconButton, Select } from '../design-system/ui/index.ts';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { requestCode } from '../utils/recordCodes.ts';

type AwardReview = {
  evaluation: BidEvaluationRecord;
  solicitation: ProcurementSolicitationRecord;
  quote: SupplierQuoteRecord | null;
  award: AwardRecord | null;
};
type StatusFilter = 'all' | 'pending' | 'awarded';

function recommendedSupplier(notes: string): string {
  return notes.match(/^#1\s+(.+?)\s+·/m)?.[1]?.trim() ?? '';
}

export function CfoSupplierAwardsPage() {
  const [reviews, setReviews] = useState<AwardReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [selected, setSelected] = useState<AwardReview | null>(null);

  async function load(signal?: AbortSignal) {
    try {
      const [evaluations, solicitations] = await Promise.all([
        evaluationsApi.listEvaluations(signal),
        evaluationsApi.listSolicitations(signal),
      ]);
      const recommended = evaluations
        .filter((item) => item.recommendation === 'award')
        .sort((a, b) => new Date(b.evaluation_date).getTime() - new Date(a.evaluation_date).getTime());
      const latestByRequisition = new Map<number, BidEvaluationRecord>();
      for (const evaluation of recommended) {
        if (!latestByRequisition.has(evaluation.requisition)) latestByRequisition.set(evaluation.requisition, evaluation);
      }
      const closedByRequisition = new Map<number, ProcurementSolicitationRecord>();
      for (const solicitation of solicitations) {
        if (solicitation.effective_status === 'CLOSED' && !closedByRequisition.has(solicitation.requisition)) {
          closedByRequisition.set(solicitation.requisition, solicitation);
        }
      }
      const candidates = [...latestByRequisition.values()].flatMap((evaluation) => {
        const solicitation = closedByRequisition.get(evaluation.requisition);
        return solicitation ? [{ evaluation, solicitation }] : [];
      });
      const result = await Promise.all(candidates.map(async ({ evaluation, solicitation }): Promise<AwardReview> => {
        const [quotes, awards] = await Promise.all([
          evaluationsApi.listQuotes(solicitation.id, signal),
          awardsApi.list(solicitation.id, signal).catch(() => [] as AwardRecord[]),
        ]);
        const supplier = recommendedSupplier(evaluation.notes);
        const quote = quotes.find((item) => item.supplier_name.toLocaleLowerCase() === supplier.toLocaleLowerCase()) ?? null;
        const award = awards.find((item) => item.status === 'FINALIZED') ?? awards.find((item) => item.status === 'DRAFT') ?? null;
        return { evaluation, solicitation, quote, award };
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
    if (!review.quote) return;
    setSaving(true);
    setError('');
    try {
      const justification = review.evaluation.notes.match(/^Reason: (.*)$/m)?.[1]?.trim()
        || 'CFO sign-off based on the submitted supplier evaluation.';
      const award = review.award?.status === 'DRAFT'
        ? review.award
        : await awardsApi.create(review.solicitation.id, {
          winning_quote: review.quote.id,
          bid_evaluation: review.evaluation.id,
          justification,
        });
      const finalized = await awardsApi.finalize(review.solicitation.id, award.id);
      setReviews((current) => current.map((item) => item.evaluation.id === review.evaluation.id ? { ...item, award: finalized } : item));
      setSelected((current) => current?.evaluation.id === review.evaluation.id ? { ...current, award: finalized } : current);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The award could not be signed off.');
    } finally {
      setSaving(false);
    }
  }

  return <DashboardPageLayout eyebrow="Delivery & orders" title="Supplier awards" description="Approve the recommended supplier award. Procurement will prepare the purchase order for your separate approval." className="cfo-supplier-awards">
    {error && <div role="alert" className="flex items-start gap-2 rounded-card border border-danger-border bg-danger-bg p-3 text-sm text-danger-text"><LuCircleAlert aria-hidden="true" className="mt-0.5 shrink-0" />{error}</div>}
    <section className="overflow-hidden rounded-card border border-line bg-panel" aria-label="Supplier award recommendations">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line p-4 sm:p-5">
        <div><h2 className="m-0 text-lg font-bold">Award recommendations</h2><p className="mb-0 mt-1 text-sm text-muted">Recommendations submitted by the evaluation team.</p></div>
        <div className="flex items-center gap-3"><label className="text-sm font-medium" htmlFor="supplier-award-status">Status</label><Select id="supplier-award-status" aria-label="Filter by status" value={filter} onChange={(event) => setFilter(event.target.value as StatusFilter)} className="w-48">
          <option value="all">All recommendations</option><option value="pending">Awaiting decision</option><option value="awarded">Awarded</option>
        </Select></div>
      </div>
      <DataTable label="Supplier award recommendations" loading={loading} rows={visible} rowKey={(item) => item.evaluation.id}
        empty={{ title: error ? 'Recommendations could not be loaded' : filter === 'awarded' ? 'No awards finalized' : 'No supplier recommendations yet', description: 'Evaluator recommendations appear here after they are submitted.' }}
        columns={[
          { key: 'request', header: 'Request', cell: (item) => <><strong>{item.evaluation.requisition_title}</strong><span className="block text-xs text-muted">{requestCode(item.evaluation.requisition)}</span></> },
          { key: 'supplier', header: 'Recommended supplier', cell: (item) => item.quote?.supplier_name ?? (recommendedSupplier(item.evaluation.notes) || 'Supplier not identified') },
          { key: 'value', header: 'Recommended value', cell: (item) => item.quote ? formatMoney(item.quote.amount, { currency: item.quote.currency }) : '—' },
          { key: 'department', header: 'Evaluator', cell: (item) => item.evaluation.evaluator_name || 'Evaluation team' },
          { key: 'date', header: 'Recommended on', cell: (item) => formatDate(item.evaluation.evaluation_date) },
          { key: 'status', header: 'Status', cell: (item) => <Badge tone={item.award?.status === 'FINALIZED' ? 'success' : 'warning'} dot>{item.award?.status === 'FINALIZED' ? 'CFO approved' : 'Awaiting decision'}</Badge> },
          { key: 'review', header: 'Review', cell: (item) => <IconButton icon={<LuEye />} aria-label={`Review ${item.evaluation.requisition_title}`} title="Review recommendation" size="sm" onClick={() => setSelected(item)} /> },
        ]} />
    </section>
    {selected && <Dialog open onClose={() => setSelected(null)} title={selected.award?.status === 'FINALIZED' ? 'Supplier award approved' : 'Review supplier recommendation'} description={selected.evaluation.requisition_title} size="lg" footer={<>
      {selected.award?.status === 'FINALIZED'
        ? <Button iconStart={<LuFileCheck2 />} onClick={() => setSelected(null)}>Done</Button>
        : <><Button variant="outline" onClick={() => setSelected(null)}>Close</Button><Button iconStart={<LuFileCheck2 />} loading={saving} disabled={!selected.quote} onClick={() => void signOff(selected)}>Approve supplier award</Button></>}
    </>}>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div><dt className="text-xs text-muted">Request</dt><dd className="mb-0 mt-1 font-semibold">{requestCode(selected.evaluation.requisition)}</dd></div>
        <div><dt className="text-xs text-muted">Recommended supplier</dt><dd className="mb-0 mt-1 font-semibold">{selected.quote?.supplier_name ?? (recommendedSupplier(selected.evaluation.notes) || 'Supplier not identified')}</dd></div>
        <div><dt className="text-xs text-muted">Quoted value</dt><dd className="mb-0 mt-1 font-semibold">{selected.quote ? formatMoney(selected.quote.amount, { currency: selected.quote.currency }) : 'Quotation could not be matched to this recommendation'}</dd></div>
        <div><dt className="text-xs text-muted">Evaluator</dt><dd className="mb-0 mt-1">{selected.evaluation.evaluator_name || 'Evaluation team'}</dd></div>
        <div><dt className="text-xs text-muted">Evaluation date</dt><dd className="mb-0 mt-1">{formatDate(selected.evaluation.evaluation_date)}</dd></div>
        <div><dt className="text-xs text-muted">Evaluation score</dt><dd className="mb-0 mt-1">{selected.evaluation.score}</dd></div>
        <div className="sm:col-span-2"><dt className="text-xs text-muted">Evaluation notes</dt><dd className="mb-0 mt-1 whitespace-pre-wrap text-sm">{selected.evaluation.notes || 'No notes provided.'}</dd></div>
        <div className="sm:col-span-2"><dt className="text-xs text-muted">Status</dt><dd className="mb-0 mt-1"><Badge tone={selected.award?.status === 'FINALIZED' ? 'success' : 'warning'} dot>{selected.award?.status === 'FINALIZED' ? 'CFO approved' : 'Awaiting decision'}</Badge></dd></div>
        {selected.award?.status === 'FINALIZED' && <div className="sm:col-span-2 rounded-lg border border-line bg-surface p-3"><p className="m-0 text-sm font-semibold">Procurement has been notified to prepare the purchase order.</p><p className="mb-0 mt-1 text-xs text-muted">Approved by {selected.award.finalized_by_name || 'CFO'} on {formatDate(selected.award.finalized_at)}. The purchase order will return here for your signature.</p></div>}
      </dl>
    </Dialog>}
  </DashboardPageLayout>;
}
