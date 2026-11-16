import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { LuCheck, LuCircleAlert, LuShieldCheck } from 'react-icons/lu';
import {
  evaluationsApi,
  type CommitteePublicReview,
  type CommitteeQuoteSubmission,
} from '../api/procurement/evaluations.ts';

type Declaration = 'none' | 'declared' | 'recused';
type QuoteDraft = {
  technical: string[];
  financial: string[];
  recommendation: 'award' | 'reject' | 'rebid';
  notes: string;
};

function emptyDraft(review: CommitteePublicReview): Record<number, QuoteDraft> {
  return Object.fromEntries(review.quotes.map((quote) => [quote.id, {
    technical: review.criteria.technical.map(() => ''),
    financial: review.criteria.financial.map(() => ''),
    recommendation: 'award' as const,
    notes: '',
  }]));
}

function scoreSection(scores: string[], criteria: CommitteePublicReview['criteria']['technical']) {
  if (scores.length !== criteria.length || scores.some((score) => score === '')) return null;
  return criteria.reduce((total, criterion, index) => total + Number(scores[index]) * Number(criterion.weight), 0) / 100;
}

export function CommitteeEvaluationPage({ token }: { token: string }) {
  const [review, setReview] = useState<CommitteePublicReview | null>(null);
  const [drafts, setDrafts] = useState<Record<number, QuoteDraft>>({});
  const [declaration, setDeclaration] = useState<Declaration>('none');
  const [declarationDetails, setDeclarationDetails] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    evaluationsApi.getCommitteeReview(token, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setReview(data);
        setDrafts(emptyDraft(data));
        setDeclaration(data.declaration_status === 'declared' || data.declaration_status === 'recused'
          ? data.declaration_status
          : 'none');
        setSubmitted(data.submitted);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'This evaluation link is unavailable.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token]);

  const sectionWeightsTotal = review
    ? Number(review.criteria.technical_weight) + Number(review.criteria.financial_weight)
    : 0;

  const allScoresComplete = useMemo(() => {
    if (!review || declaration !== 'none') return false;
    return review.quotes.every((quote) => {
      const draft = drafts[quote.id];
      return Boolean(draft
        && draft.technical.every((value) => value !== '' && Number(value) >= 0 && Number(value) <= 100)
        && draft.financial.every((value) => value !== '' && Number(value) >= 0 && Number(value) <= 100));
    });
  }, [review, drafts, declaration]);

  function updateDraft(quoteId: number, change: Partial<QuoteDraft>) {
    setDrafts((current) => ({
      ...current,
      [quoteId]: { ...current[quoteId], ...change },
    }));
  }

  function updateScores(quoteId: number, section: 'technical' | 'financial', index: number, value: string) {
    const current = drafts[quoteId];
    if (!current) return;
    const values = [...current[section]];
    values[index] = value;
    updateDraft(quoteId, { [section]: values });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!review) return;
    setSaving(true);
    setError('');
    try {
      const evaluations: CommitteeQuoteSubmission[] = declaration === 'none'
        ? review.quotes.map((quote) => {
          const draft = drafts[quote.id];
          return {
            quote_id: quote.id,
            technical_scores: draft.technical.map(Number),
            financial_scores: draft.financial.map(Number),
            recommendation: draft.recommendation,
            notes: draft.notes,
          };
        })
        : [];
      await evaluationsApi.submitCommitteeReview(token, {
        declaration_status: declaration,
        declaration_details: declarationDetails.trim(),
        evaluations,
      });
      setSubmitted(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your evaluation could not be submitted.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="rounded-2xl bg-[#203468] p-6 text-white sm:p-8">
          <p className="m-0 text-xs font-bold uppercase tracking-[0.18em] text-amber-300">Greenhill Schools · Secure review</p>
          <h1 className="mb-0 mt-3 text-2xl font-bold">Supplier evaluation</h1>
          {review && <p className="mb-0 mt-2 text-sm text-white/80">For {review.reviewer_name} · {review.solicitation.reference}</p>}
        </header>

        {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800"><LuCircleAlert className="mt-0.5 shrink-0" size={18}/>{error}</div>}
        {loading && <p role="status" className="rounded-xl border bg-white p-5 text-sm text-slate-600">Loading your assigned evaluation…</p>}

        {!loading && !review && <section className="rounded-xl border bg-white p-6"><h2 className="m-0 text-lg font-bold">Link unavailable</h2><p className="mb-0 mt-2 text-sm text-slate-600">This private link may have expired, been revoked, or been entered incorrectly. Contact the Procurement Officer who invited you.</p></section>}

        {review && submitted && <section role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-6 text-emerald-900"><LuCheck size={22}/><h2 className="mb-0 mt-2 text-lg font-bold">Response submitted</h2><p className="mb-0 mt-1 text-sm">Your declaration and assigned evaluation have been recorded. This link can no longer submit changes.</p></section>}

        {review && !submitted && <>
          <section className="rounded-xl border bg-white p-5 sm:p-6"><div className="flex items-start gap-3"><span className="rounded-lg bg-blue-50 p-2 text-blue-800"><LuShieldCheck size={19}/></span><div><h2 className="m-0 text-base font-bold">{review.solicitation.title || review.solicitation.reference}</h2><p className="mb-0 mt-1 whitespace-pre-wrap text-sm text-slate-600">{review.solicitation.instructions}</p><p className="mb-0 mt-2 text-xs text-slate-500">This link is limited to {review.quotes.length} supplier quote{review.quotes.length === 1 ? '' : 's'} assigned to you. It expires {new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(review.expires_at))}.</p></div></div>
            {review.solicitation.technical_specifications && <div className="mt-4 rounded-lg bg-slate-50 p-4"><h3 className="m-0 text-sm font-semibold">Requirements and specifications</h3><p className="mb-0 mt-2 whitespace-pre-wrap text-sm text-slate-700">{review.solicitation.technical_specifications}</p></div>}
            {review.solicitation.items.length > 0 && <div className="mt-4"><h3 className="m-0 text-sm font-semibold">Requested items</h3><ul className="mt-2 space-y-2 p-0">{review.solicitation.items.map((item, index) => <li key={`${item.name}-${index}`} className="rounded-lg bg-slate-50 p-3 text-sm"><strong>{item.name}</strong><span className="ml-2 text-slate-500">{item.quantity} {item.unit}</span>{item.details && <p className="mb-0 mt-1 whitespace-pre-wrap text-slate-600">{item.details}</p>}</li>)}</ul></div>}
          </section>

          <form onSubmit={(event) => void submit(event)} className="space-y-5">
            <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 sm:p-6"><h2 className="m-0 text-base font-bold">Conflict of interest declaration</h2><p className="mb-3 mt-1 text-sm text-amber-900">Declare before submitting scores. A conflict declaration or recusal closes this evaluation without accepting scores.</p><div className="grid gap-2 sm:grid-cols-3">{([['none', 'No conflict'], ['declared', 'Conflict declared'], ['recused', 'Recuse myself']] as const).map(([value, label]) => <label key={value} className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-white p-3 text-sm"><input type="radio" name="committee-coi" value={value} checked={declaration === value} onChange={() => setDeclaration(value)} />{label}</label>)}</div>{declaration !== 'none' && <label className="mt-3 block text-sm font-semibold">Explain the conflict or recusal<textarea required value={declarationDetails} onChange={(event) => setDeclarationDetails(event.target.value)} maxLength={5000} rows={3} className="mt-1 block w-full rounded-lg border border-amber-200 bg-white p-3 text-sm font-normal" /></label>}</section>

            {declaration === 'none' && <>
              <section className="rounded-xl border bg-white p-5 sm:p-6"><h2 className="m-0 text-base font-bold">Scoring weights</h2><p className="mb-0 mt-1 text-sm text-slate-600">Use the same approved criteria and weights for every supplier assigned to you.</p><p className="mb-0 mt-3 text-sm font-semibold">Technical {review.criteria.technical_weight}% · Financial {review.criteria.financial_weight}% · Total {sectionWeightsTotal}%</p></section>

              {review.quotes.map((quote) => {
                const draft = drafts[quote.id];
                if (!draft) return null;
                const technicalScore = scoreSection(draft.technical, review.criteria.technical);
                const financialScore = scoreSection(draft.financial, review.criteria.financial);
                const combined = technicalScore !== null && financialScore !== null
                  ? (technicalScore * Number(review.criteria.technical_weight) + financialScore * Number(review.criteria.financial_weight)) / 100
                  : null;
                return <section key={quote.id} className="space-y-4 rounded-xl border bg-white p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3"><div><p className="m-0 text-xs font-semibold uppercase tracking-wide text-blue-800">Assigned supplier quote</p><h2 className="mb-0 mt-1 text-lg font-bold">{quote.supplier_name}</h2><p className="mb-0 mt-1 text-xs text-slate-500">Submitted {new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium' }).format(new Date(quote.submitted_at))}</p></div><strong className="text-base text-blue-900">{quote.currency} {Number(quote.amount).toLocaleString('en-UG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>
                  <div className="rounded-lg bg-slate-50 p-4"><h3 className="m-0 text-sm font-semibold">Supplier response</h3><p className="mb-0 mt-2 whitespace-pre-wrap text-sm text-slate-700">{quote.response}</p></div>
                  {([['technical', 'Technical criteria', review.criteria.technical, technicalScore], ['financial', 'Financial criteria', review.criteria.financial, financialScore]] as const).map(([section, title, rows, score]) => <fieldset key={section} className="space-y-3 rounded-lg border p-4"><legend className="px-1 text-sm font-bold">{title} · {score === null ? '—' : `${score.toFixed(2)} / 100`}</legend>{rows.map((criterion, index) => <label key={`${criterion.name}-${index}`} className="grid items-center gap-2 text-sm sm:grid-cols-[minmax(0,1fr)_10rem]"><span>{criterion.name}<small className="ml-2 text-slate-500">Weight {criterion.weight}%</small></span><input required type="number" min="0" max="100" step="0.01" value={draft[section][index]} onChange={(event) => updateScores(quote.id, section, index, event.target.value)} aria-label={`${title}: ${criterion.name} score`} placeholder="Score 0–100" className="rounded-lg border px-3 py-2 text-sm" /></label>)}</fieldset>)}
                  <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-semibold">Recommendation<select value={draft.recommendation} onChange={(event) => updateDraft(quote.id, { recommendation: event.target.value as QuoteDraft['recommendation'] })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2.5 text-sm font-normal"><option value="award">Recommend award</option><option value="reject">Recommend rejection</option><option value="rebid">Recommend rebid</option></select></label><p className="m-0 self-end rounded-lg bg-blue-50 p-3 text-sm font-semibold text-blue-900">Overall weighted score: {combined === null ? 'Complete all criteria' : `${combined.toFixed(2)} / 100`}</p></div>
                  <label className="block text-sm font-semibold">Evaluator notes<textarea value={draft.notes} onChange={(event) => updateDraft(quote.id, { notes: event.target.value })} maxLength={5000} rows={3} className="mt-1 block w-full rounded-lg border px-3 py-2.5 text-sm font-normal" /></label>
                </section>;
              })}
            </>}

            <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-5"><p className="m-0 max-w-2xl text-sm text-slate-600">Submitting is final. Your scores are saved separately for each quote assigned to you.</p><button type="submit" disabled={saving || (declaration === 'none' && !allScoresComplete) || (declaration !== 'none' && !declarationDetails.trim())} className="rounded-lg bg-[#203468] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Submitting…' : declaration === 'none' ? 'Submit assigned evaluations' : 'Submit declaration and close evaluation'}</button></section>
          </form>
        </>}
      </div>
    </main>
  );
}
