import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { LuAward, LuCircleAlert, LuCircleCheck, LuFileText, LuRefreshCw } from 'react-icons/lu';
import { awardsApi, type AwardRecord } from '../../api/procurement/awards.ts';
import type { BidEvaluationRecord, ConflictDeclarationRecord, ProcurementSolicitationRecord, SupplierQuoteRecord } from '../../api/procurement/evaluations.ts';
import { Dialog, Select, Textarea } from '../../design-system/ui/index.ts';
import { formatDate, formatDateTime, formatMoney } from '../../lib/format/index.ts';

export interface AwardPanelProps {
  /** The closed solicitation of the selected requisition, or null when none has closed yet. */
  solicitation: ProcurementSolicitationRecord | null;
  quotes: SupplierQuoteRecord[];
  quotesLoading?: boolean;
  /** Saved bid evaluations for the selected requisition. */
  evaluations: BidEvaluationRecord[];
  /** The current officer's conflict declaration for the requisition, if any. */
  declaration?: ConflictDeclarationRecord;
  onOpenTab: (tab: 'quotes' | 'matrix' | 'declaration') => void;
  /** Called after finalizing, so the page can reload quote statuses. */
  onFinalized?: () => void;
  /** Opens purchase order creation once an award is final. */
  onCreatePurchaseOrder?: () => void;
  /** Pre-selects the bid the evaluation ranked first. */
  initialQuoteId?: number | null;
  /** Carries the evaluation's reason into the award justification. */
  initialJustification?: string;
}

const panel = 'rounded-xl border border-line bg-panel p-4 sm:p-5';
const warning = 'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200';
const primary = 'rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';
const secondary = 'rounded-lg border border-line bg-panel px-4 py-2.5 text-sm font-semibold text-content hover:bg-surface disabled:opacity-50';

export function AwardPanel({ solicitation, quotes, quotesLoading = false, evaluations, declaration, onOpenTab, onFinalized, onCreatePurchaseOrder, initialQuoteId = null, initialJustification = '' }: AwardPanelProps) {
  const [awards, setAwards] = useState<AwardRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [quoteId, setQuoteId] = useState<number | null>(initialQuoteId);
  const [evaluationId, setEvaluationId] = useState<number | null>(null);
  const [justification, setJustification] = useState(initialJustification);
  const [formError, setFormError] = useState('');
  const [confirming, setConfirming] = useState<AwardRecord | null>(null);
  const solicitationId = solicitation?.id ?? null;

  const awardRecommendations = useMemo(
    () => evaluations.filter((item) => item.recommendation === 'award'),
    [evaluations],
  );
  const finalized = awards.find((item) => item.status === 'FINALIZED') ?? null;
  const drafts = awards.filter((item) => item.status === 'DRAFT');
  const rankedQuotes = useMemo(() => [...quotes].sort((a, b) => Number(a.amount) - Number(b.amount)), [quotes]);
  const quoteFor = (id: number) => quotes.find((quote) => quote.id === id);

  async function loadAwards(id: number, signal?: AbortSignal) {
    setLoading(true); setError('');
    try {
      const items = await awardsApi.list(id, signal);
      if (!signal?.aborted) setAwards(items);
    } catch (reason) {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : 'Awards could not be loaded.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    setAwards([]); setNotice(''); setError(''); setFormError('');
    setQuoteId(initialQuoteId); setJustification(initialJustification);
    if (solicitationId === null) return;
    const controller = new AbortController();
    void loadAwards(solicitationId, controller.signal);
    return () => controller.abort();
    // The initial values only seed the form when the solicitation changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solicitationId]);

  useEffect(() => {
    setEvaluationId((current) => current && awardRecommendations.some((item) => item.id === current) ? current : awardRecommendations[0]?.id ?? null);
  }, [awardRecommendations]);

  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!solicitation) return;
    if (!quoteId) { setFormError('Choose the winning quotation.'); return; }
    if (!justification.trim()) { setFormError('Explain why this supplier is being awarded.'); return; }
    setFormError(''); setSaving(true); setError(''); setNotice('');
    try {
      const saved = await awardsApi.create(solicitation.id, {
        winning_quote: quoteId,
        bid_evaluation: evaluationId,
        justification: justification.trim(),
      });
      setAwards((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      setQuoteId(null); setJustification('');
      setNotice(`Draft award ${saved.reference} saved. Finalize it to notify the suppliers.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The award could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  async function finalize(award: AwardRecord) {
    if (!solicitation) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const saved = await awardsApi.finalize(solicitation.id, award.id);
      setAwards((current) => current.map((item) => item.id === saved.id ? saved : item));
      setNotice(`Award ${saved.reference} is final. The suppliers have been notified of the outcome.`);
      onFinalized?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The award could not be finalized.');
      if (solicitationId !== null) void loadAwards(solicitationId);
    } finally {
      setSaving(false);
      setConfirming(null);
    }
  }

  const header = <div className="mb-4 flex items-start justify-between gap-3">
    <div className="flex items-start gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuAward size={19} aria-hidden="true"/></span><div><h3 className="m-0 text-base font-bold">Award</h3><p className="mb-0 mt-1 text-sm text-muted">Choose the winning quotation, record the justification, then finalize the award.</p></div></div>
    {solicitationId !== null && <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-content hover:bg-surface disabled:opacity-50" onClick={() => void loadAwards(solicitationId)} disabled={loading}><LuRefreshCw size={13} aria-hidden="true"/>Refresh</button>}
  </div>;

  if (!solicitation) return <section className={panel}>{header}<p className="m-0 rounded-lg bg-surface p-4 text-sm text-muted">There is no closed RFQ or tender for this requisition yet. An award can be made after the closing date has passed and the bids have been evaluated.</p></section>;

  const blocker = !declaration
    ? { text: 'Complete your conflict of interest declaration before making an award.', tab: 'declaration' as const, action: 'Declare now' }
    : declaration.status !== 'none'
      ? { text: `You cannot make this award because your declaration is “${declaration.status}”.`, tab: null, action: '' }
      : awardRecommendations.length === 0
        ? { text: 'Save an evaluation that recommends an award before choosing the winner.', tab: 'matrix' as const, action: 'Open evaluation' }
        : null;

  const takenQuoteIds = new Set(awards.map((item) => item.winning_quote));

  return <section className={`${panel} space-y-4`} aria-label="Award">
    {header}
    {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><LuCircleAlert className="mt-0.5 shrink-0" size={16}/>{error}</div>}
    {notice && <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"><LuCircleCheck size={16}/>{notice}</div>}
    {loading && <p role="status" className="m-0 text-sm text-muted">Loading awards…</p>}

    {finalized && <article className="rounded-lg border border-emerald-300 bg-emerald-50/60 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
      <p className="m-0 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Final award</p>
      <h4 className="mb-0 mt-1 text-base font-bold">{finalized.reference} · {quoteFor(finalized.winning_quote)?.supplier_name ?? finalized.winning_quote_reference}</h4>
      <p className="mb-0 mt-1 text-sm text-muted">{quoteFor(finalized.winning_quote) ? formatMoney(quoteFor(finalized.winning_quote)!.amount, { currency: quoteFor(finalized.winning_quote)!.currency }) + ' · ' : ''}Finalized {formatDateTime(finalized.finalized_at)}</p>
      <p className="mb-0 mt-3 whitespace-pre-wrap text-sm">{finalized.justification}</p>
      {onCreatePurchaseOrder && <button type="button" className={`${primary} mt-4`} onClick={onCreatePurchaseOrder}>Create purchase order</button>}
    </article>}

    {!finalized && drafts.length > 0 && <div className="space-y-2">
      <h4 className="m-0 text-sm font-bold">Draft awards</h4>
      <ul className="m-0 space-y-2 p-0">{drafts.map((award) => { const quote = quoteFor(award.winning_quote); return <li key={award.id} className="list-none rounded-lg border border-line bg-surface p-3">
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><strong className="block text-sm">{award.reference} · {quote?.supplier_name ?? award.winning_quote_reference}</strong><small className="text-xs text-muted">{quote ? `${formatMoney(quote.amount, { currency: quote.currency })} · ` : ''}Drafted {formatDate(award.awarded_at)}</small><p className="mb-0 mt-2 whitespace-pre-wrap text-sm text-muted">{award.justification}</p></div>
          <button type="button" className={primary} disabled={saving || Boolean(blocker)} onClick={() => setConfirming(award)}>Finalize award</button></div>
      </li>; })}</ul>
    </div>}

    {!finalized && blocker && <div role="alert" className={warning}><span className="flex items-center gap-2"><LuCircleAlert size={16}/>{blocker.text}</span>{blocker.tab && <button type="button" className="font-bold underline" onClick={() => onOpenTab(blocker.tab!)}>{blocker.action}</button>}</div>}

    {!finalized && !blocker && <form onSubmit={(event) => void createDraft(event)} className="space-y-4 border-t border-line pt-4" noValidate>
      <h4 className="m-0 text-sm font-bold">{drafts.length ? 'Draft another award' : 'Choose the winning quotation'}</h4>
      {quotesLoading ? <p role="status" className="m-0 text-sm text-muted">Loading quotations…</p> : rankedQuotes.length === 0 ? <div className={warning}><span>No quotations are available for this solicitation.</span><button type="button" className="font-bold underline" onClick={() => onOpenTab('quotes')}>View bids</button></div> :
        <fieldset className="m-0 space-y-2 border-0 p-0"><legend className="sr-only">Winning quotation</legend>{rankedQuotes.map((quote, index) => { const taken = takenQuoteIds.has(quote.id); return <label key={quote.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${quoteId === quote.id ? 'border-accent bg-accent/5' : 'border-line bg-surface'} ${taken ? 'cursor-not-allowed opacity-60' : ''}`}>
          <input type="radio" name="winning-quote" value={quote.id} checked={quoteId === quote.id} disabled={taken} onChange={() => setQuoteId(quote.id)} className="mt-1 accent-accent"/>
          <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center justify-between gap-2"><strong>{quote.supplier_name}</strong><span className="font-semibold tabular-nums">{formatMoney(quote.amount, { currency: quote.currency })}</span></span><span className="mt-1 block text-xs text-muted">{index === 0 ? 'Lowest price' : `#${index + 1} by price`} · Submitted {formatDate(quote.submitted_at)}{taken ? ' · Already has a draft award' : ''}</span></span>
        </label>; })}</fieldset>}
      <label className="block text-sm font-semibold">Supporting evaluation
        <Select value={evaluationId ?? ''} onChange={(event) => setEvaluationId(event.target.value ? Number(event.target.value) : null)} className="mt-1.5 w-full">
          {awardRecommendations.map((item) => <option key={item.id} value={item.id}>{formatDate(item.evaluation_date)} · {item.evaluator_name || 'Procurement Officer'} · {Number(item.score).toFixed(2)} / 100</option>)}
        </Select>
      </label>
      <label className="block text-sm font-semibold" htmlFor="award-justification">Justification
        <Textarea id="award-justification" value={justification} onChange={(event) => setJustification(event.target.value)} rows={4} maxLength={2000} placeholder="Why this quotation offers the best value, referring to the evaluation." className="mt-1.5 w-full" aria-invalid={formError && !justification.trim() ? true : undefined}/>
      </label>
      {formError && <p role="alert" className="m-0 text-sm text-rose-700 dark:text-rose-300">{formError}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="m-0 flex items-center gap-2 text-xs text-muted"><LuFileText size={14}/>A draft can be reviewed before it is finalized. Suppliers are not told until you finalize.</p><button type="submit" className={primary} disabled={saving}>{saving ? 'Saving…' : 'Save draft award'}</button></div>
    </form>}

    <Dialog
      open={confirming !== null}
      onClose={() => setConfirming(null)}
      size="sm"
      title="Finalize this award?"
      description={confirming ? `${confirming.reference} goes to ${quoteFor(confirming.winning_quote)?.supplier_name ?? confirming.winning_quote_reference}.` : undefined}
      footer={<div className="flex justify-end gap-2"><button type="button" className={secondary} onClick={() => setConfirming(null)} disabled={saving}>Cancel</button><button type="button" className={primary} onClick={() => confirming && void finalize(confirming)} disabled={saving}>{saving ? 'Finalizing…' : 'Finalize award'}</button></div>}
    >
      <p className="m-0 text-sm">The winning supplier is told they won and every other supplier is told their quotation was not selected. This can’t be undone.</p>
    </Dialog>
  </section>;
}
