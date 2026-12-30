import { useState, type FormEvent } from 'react';
import { LuFileText } from 'react-icons/lu';
import { awardsApi, type AwardRecord } from '../../../api/procurement/awards.ts';
import type {
  BidEvaluationRecord,
  SupplierQuoteRecord,
} from '../../../api/procurement/evaluations.ts';
import { Select, Textarea } from '../../../design-system/ui/index.ts';
import { formatDate, formatMoney } from '../../../lib/format/index.ts';
import { evaluatorName } from './awardFacts.ts';

export const awardWarning =
  'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200';
export const awardPrimary =
  'rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';
const warning = awardWarning;
const primary = awardPrimary;
const secondary =
  'rounded-lg border border-line bg-panel px-4 py-2.5 text-sm font-semibold text-content hover:bg-surface disabled:opacity-50';

/** Chooses the winning quotation and saves it as a draft award. Suppliers are not told yet. */
export function AwardDraftForm({
  solicitationId,
  quotes,
  quotesLoading,
  awardRecommendations,
  takenQuoteIds,
  hasDrafts,
  initialQuoteId,
  initialJustification,
  onSaved,
  onCancel,
  onOpenTab,
}: {
  solicitationId: number;
  quotes: SupplierQuoteRecord[];
  quotesLoading: boolean;
  /** Saved evaluations that recommend an award; the first is chosen by default. */
  awardRecommendations: BidEvaluationRecord[];
  /** Quotations that already have an award, which cannot be chosen again. */
  takenQuoteIds: Set<number>;
  hasDrafts: boolean;
  initialQuoteId: number | null;
  initialJustification: string;
  onSaved: (award: AwardRecord) => void;
  onCancel: () => void;
  onOpenTab: (tab: 'quotes') => void;
}) {
  const [quoteId, setQuoteId] = useState<number | null>(initialQuoteId);
  const [chosenEvaluationId, setEvaluationId] = useState<number | null>(null);
  const [justification, setJustification] = useState(initialJustification);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const rankedQuotes = [...quotes].sort((a, b) => Number(a.amount) - Number(b.amount));
  // With only one quotation left to choose, it is the winner: no need to tick it.
  const choosable = rankedQuotes.filter((quote) => !takenQuoteIds.has(quote.id));
  const selectedQuoteId = quoteId ?? (choosable.length === 1 ? choosable[0].id : null);

  // The chosen evaluation, or the first one that recommends an award.
  const evaluationId =
    chosenEvaluationId && awardRecommendations.some((item) => item.id === chosenEvaluationId)
      ? chosenEvaluationId
      : (awardRecommendations[0]?.id ?? null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedQuoteId) {
      setFormError('Choose the winning quotation.');
      return;
    }
    if (!justification.trim()) {
      setFormError('Explain why this supplier is being awarded.');
      return;
    }
    setFormError('');
    setSaving(true);
    try {
      onSaved(
        await awardsApi.create(solicitationId, {
          winning_quote: selectedQuoteId,
          bid_evaluation: evaluationId,
          justification: justification.trim(),
        }),
      );
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : 'The award could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void save(event)}
      className="space-y-4 border-t border-line pt-4"
      noValidate
    >
      <h4 className="m-0 text-sm font-bold">
        {hasDrafts ? 'Award a different supplier' : 'Choose the winning quotation'}
      </h4>
      {quotesLoading ? (
        <p role="status" className="m-0 text-sm text-muted">
          Loading quotations…
        </p>
      ) : rankedQuotes.length === 0 ? (
        <div className={warning}>
          <span>No quotations are available for this solicitation.</span>
          <button type="button" className="font-bold underline" onClick={() => onOpenTab('quotes')}>
            View bids
          </button>
        </div>
      ) : (
        <fieldset className="m-0 space-y-2 border-0 p-0">
          <legend className="sr-only">Winning quotation</legend>
          {rankedQuotes.map((quote, index) => {
            const taken = takenQuoteIds.has(quote.id);
            return (
              <label
                key={quote.id}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${selectedQuoteId === quote.id ? 'border-accent bg-accent/5' : 'border-line bg-surface'} ${taken ? 'cursor-not-allowed opacity-60' : ''}`}
              >
                <input
                  type="radio"
                  name="winning-quote"
                  value={quote.id}
                  checked={selectedQuoteId === quote.id}
                  disabled={taken}
                  onChange={() => setQuoteId(quote.id)}
                  className="mt-1 accent-accent"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{quote.supplier_name}</strong>
                    <span className="font-semibold tabular-nums">
                      {formatMoney(quote.amount, { currency: quote.currency })}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-muted">
                    {index === 0 ? 'Lowest price' : `#${index + 1} by price`} · Submitted{' '}
                    {formatDate(quote.submitted_at)}
                    {taken ? ' · Already has a draft award' : ''}
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
      {awardRecommendations.length > 0 && <label className="block text-sm font-semibold">
        Supporting evaluation
        <Select
          value={evaluationId ?? ''}
          onChange={(event) =>
            setEvaluationId(event.target.value ? Number(event.target.value) : null)
          }
          className="mt-1.5 w-full"
        >
          {awardRecommendations.map((item) => (
            <option key={item.id} value={item.id}>
              {formatDate(item.evaluation_date)} · {evaluatorName(item)} ·{' '}
              {Number(item.score).toFixed(2)} / 100
            </option>
          ))}
        </Select>
      </label>}
      <label className="block text-sm font-semibold" htmlFor="award-justification">
        Justification
        <Textarea
          id="award-justification"
          value={justification}
          onChange={(event) => setJustification(event.target.value)}
          rows={4}
          maxLength={2000}
          placeholder="Explain why you chose this supplier."
          className="mt-1.5 w-full"
          aria-invalid={formError && !justification.trim() ? true : undefined}
        />
      </label>
      {formError && (
        <p role="alert" className="m-0 text-sm text-rose-700 dark:text-rose-300">
          {formError}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 flex items-center gap-2 text-xs text-muted">
          <LuFileText size={14} />A draft can be reviewed before it is finalized. Suppliers are not
          told until you finalize.
        </p>
        <div className="flex flex-wrap gap-2">
          {hasDrafts && (
            <button type="button" className={secondary} onClick={onCancel}>
              Keep current draft
            </button>
          )}
          <button type="submit" className={primary} disabled={saving}>
            {saving ? 'Saving…' : 'Save draft award'}
          </button>
        </div>
      </div>
    </form>
  );
}
