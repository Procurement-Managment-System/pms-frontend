import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { LuCircleAlert, LuCircleCheck, LuLock, LuShieldCheck } from 'react-icons/lu';
import {
  committeeErrorCode,
  committeeMemberApi,
  committeeUnavailableMessage,
  isCommitteeUnavailable,
  type CommitteeDecision,
  type CommitteeMemberAssignment,
  type CommitteeQuote,
} from '../api/procurement/committee.ts';
import { Checkbox, Dialog, Input, Select, Textarea } from '../design-system/ui/index.ts';
import { formatAmount, formatDate, formatDateTime, formatMoney } from '../lib/format/index.ts';
import {
  draftFromScores,
  draftKey,
  missingScores,
  scoresFromDraft,
  scoringComplete,
  sectionScore,
  validScore,
  weightedTotal,
  type DraftScores,
} from '../lib/procurement/committeeScoring.ts';
import { requestCode } from '../utils/recordCodes.ts';

const card = 'rounded-xl border border-line bg-panel p-4 sm:p-5';
const primary = 'rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';
const secondary = 'rounded-lg border border-line bg-panel px-4 py-2.5 text-sm font-semibold text-content hover:bg-surface disabled:opacity-50';
const decisionLabel: Record<CommitteeDecision, string> = { award: 'Award', reject: 'Reject all bids', rebid: 'Rebid' };

const linkProblems: Record<string, { title: string; text: string }> = {
  invalid_link: { title: 'This link is not valid', text: 'Check that you opened the whole link from your invitation email. If it still does not work, ask the procurement officer for a new one.' },
  link_expired: { title: 'This link has expired', text: 'Ask the procurement officer to send you a new link.' },
  link_revoked: { title: 'This link was withdrawn', text: 'The procurement officer removed you from this committee or sent you a newer link. Use the most recent invitation email.' },
};

function Shell({ children }: { children: ReactNode }) {
  return <main className="min-h-screen bg-surface px-4 py-8 text-content sm:px-6"><div className="mx-auto max-w-4xl space-y-4">
    <header className="rounded-2xl border border-line bg-panel p-5 sm:p-7"><p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-accent">GreenHill · Evaluation Committee</p><h1 className="m-0 text-2xl font-bold">Supplier evaluation</h1><p className="mb-0 mt-2 text-sm text-muted">Declare any conflict of interest, score each bid against the published criteria, then submit your evaluation.</p></header>
    {children}
    <p className="m-0 text-center text-xs text-muted">This link is personal to you. Don’t forward it.</p>
  </div></main>;
}

function Message({ tone = 'info', title, children }: { tone?: 'info' | 'warning' | 'success'; title: string; children: ReactNode }) {
  const tones = {
    info: 'border-line bg-panel',
    warning: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200',
    success: 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200',
  };
  return <section role="status" className={`rounded-xl border p-5 ${tones[tone]}`}><h2 className="m-0 text-base font-bold">{title}</h2><div className="mt-2 text-sm">{children}</div></section>;
}

export function EvaluationCommitteeMemberPage({ token }: { token: string }) {
  const [assignment, setAssignment] = useState<CommitteeMemberAssignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<{ title: string; text: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setProblem(null);
    void committeeMemberApi.get(token, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        // An answer without the assignment's shape means the server has no committee endpoint yet.
        if (!data || typeof data !== 'object' || !('solicitation' in data) || !Array.isArray(data.criteria)) setProblem({ title: 'Committee evaluation is not available yet', text: committeeUnavailableMessage });
        else setAssignment(data);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        if (isCommitteeUnavailable(reason)) setProblem({ title: 'Committee evaluation is not available yet', text: committeeUnavailableMessage });
        else setProblem(linkProblems[committeeErrorCode(reason) ?? ''] ?? { title: 'Your evaluation could not be opened', text: reason instanceof Error ? reason.message : 'Please try again in a moment.' });
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token]);

  if (loading) return <Shell><p role="status" className="m-0 text-center text-sm text-muted">Opening your evaluation…</p></Shell>;
  if (problem || !assignment) return <Shell><Message tone="warning" title={problem?.title ?? 'Your evaluation could not be opened'}>{problem?.text}</Message></Shell>;

  return <Shell>
    <section className={`${card} grid gap-3 sm:grid-cols-3`} aria-label="Assignment">
      <div><span className="block text-xs text-muted">Evaluating</span><strong className="text-sm">{assignment.solicitation.reference} · {assignment.solicitation.title || assignment.requisition.title}</strong></div>
      <div><span className="block text-xs text-muted">Request</span><strong className="text-sm">{requestCode(assignment.requisition.id)} · {assignment.requisition.title}</strong></div>
      <div><span className="block text-xs text-muted">{assignment.deadline ? 'Submit by' : 'Link valid until'}</span><strong className="text-sm">{formatDate(assignment.deadline ?? assignment.link_expires_at)}</strong></div>
    </section>
    {assignment.status === 'RECUSED' ? <Message tone="warning" title="You recused yourself">You declared a conflict of interest{assignment.declaration?.declared_at ? ` on ${formatDateTime(assignment.declaration.declared_at)}` : ''}, so you won’t see or score these bids. The procurement officer has been told. Thank you.</Message>
      : assignment.status === 'SUBMITTED' ? <SubmittedView assignment={assignment} />
        : !assignment.declaration?.declared_at ? <DeclarationStep token={token} assignment={assignment} onSaved={setAssignment} />
          : <ScoringStep token={token} assignment={assignment} onSaved={setAssignment} />}
  </Shell>;
}

function DeclarationStep({ token, assignment, onSaved }: { token: string; assignment: CommitteeMemberAssignment; onSaved: (value: CommitteeMemberAssignment) => void }) {
  const [choice, setChoice] = useState<'none' | 'recused' | null>(null);
  const [details, setDetails] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmRecusal, setConfirmRecusal] = useState(false);

  async function save() {
    setSaving(true); setError('');
    try {
      onSaved(await committeeMemberApi.declare(token, { status: choice!, details: details.trim() }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your declaration could not be saved.');
    } finally {
      setSaving(false); setConfirmRecusal(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!choice) { setError('Choose whether you have a conflict of interest.'); return; }
    if (choice === 'recused' && !details.trim()) { setError('Describe the conflict, for the record.'); return; }
    if (choice === 'none' && !confirmed) { setError('Confirm the declaration before you continue.'); return; }
    if (choice === 'recused') { setError(''); setConfirmRecusal(true); return; }
    void save();
  }

  return <form className={`${card} space-y-4`} onSubmit={submit} noValidate aria-label="Conflict of interest declaration">
    <div className="flex items-start gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuShieldCheck size={20} aria-hidden="true"/></span><div><h2 className="m-0 text-base font-bold">Step 1 · Conflict of interest</h2><p className="mb-0 mt-1 text-sm text-muted">You will see the bids only after declaring that you have no conflict with any bidder. If you have one, you will be recused and the procurement officer told.</p></div></div>
    <fieldset className="m-0 grid gap-2 border-0 p-0 sm:grid-cols-2"><legend className="sr-only">Your declaration</legend>
      {([['none', 'I have no conflict of interest', 'No personal, family or business interest in any bidder.'], ['recused', 'I have a conflict, recuse me', 'You will not see or score the bids.']] as const).map(([value, label, help]) => <label key={value} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm ${choice === value ? 'border-accent bg-accent/5' : 'border-line bg-surface'}`}><input type="radio" name="declaration" value={value} checked={choice === value} onChange={() => setChoice(value)} className="mt-1 accent-[var(--accent)]"/><span><strong className="block">{label}</strong><span className="text-xs text-muted">{help}</span></span></label>)}
    </fieldset>
    {choice === 'recused' && <label className="block text-sm font-semibold" htmlFor="conflict-details">Describe the conflict<Textarea id="conflict-details" rows={3} maxLength={2000} value={details} onChange={(event) => setDetails(event.target.value)} className="mt-1.5 w-full"/></label>}
    {choice === 'none' && <Checkbox label="I confirm this is true, and I will tell the procurement officer at once if a conflict arises during the evaluation." checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />}
    {error && <p role="alert" className="m-0 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    <div className="flex justify-end"><button type="submit" className={primary} disabled={saving}>{saving ? 'Saving…' : 'Save declaration'}</button></div>
    <Dialog open={confirmRecusal} onClose={() => setConfirmRecusal(false)} size="sm" title="Recuse yourself?"
      footer={<div className="flex justify-end gap-2"><button type="button" className={secondary} onClick={() => setConfirmRecusal(false)}>Cancel</button><button type="button" className={primary} disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Recuse me'}</button></div>}>
      <p className="m-0 text-sm">You won’t be able to see or score the bids for {assignment.solicitation.reference}, and this can’t be changed from your link.</p>
    </Dialog>
  </form>;
}

function QuoteSummary({ quote }: { quote: CommitteeQuote }) {
  return <div className="space-y-2 text-sm">
    <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted"><span>Submitted {formatDate(quote.submitted_at)}</span><span>Delivery: {quote.delivery_date ? formatDate(quote.delivery_date) : quote.delivery_days ? `${quote.delivery_days} days` : 'not stated'}</span><span>Payment: {quote.payment_terms || 'not stated'}</span><span>Valid until {formatDate(quote.valid_until, { missing: 'not stated' })}</span></div>
    <p className="m-0 whitespace-pre-wrap">{quote.response}</p>
    {quote.delivery_terms && <p className="m-0 text-xs text-muted">Delivery terms: {quote.delivery_terms}</p>}
    {quote.lines.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-left text-xs"><thead className="text-muted"><tr><th className="py-1">Item</th><th className="py-1">Qty</th><th className="py-1 text-right">Unit price</th><th className="py-1 text-right">Line total</th></tr></thead><tbody className="divide-y divide-line">{quote.lines.map((line) => <tr key={line.line_key}><td className="py-1">Item {line.line_key}</td><td className="py-1">{line.quantity}</td><td className="py-1 text-right">{formatAmount(line.unit_price)}</td><td className="py-1 text-right">{formatAmount(line.line_total)}</td></tr>)}</tbody></table></div>}
  </div>;
}

function ScoringStep({ token, assignment, onSaved }: { token: string; assignment: CommitteeMemberAssignment; onSaved: (value: CommitteeMemberAssignment) => void }) {
  const [draft, setDraft] = useState<DraftScores>(() => draftFromScores(assignment.scores));
  const [decision, setDecision] = useState<CommitteeDecision>(assignment.recommendation?.decision ?? 'award');
  const [recommendedQuote, setRecommendedQuote] = useState<number | null>(assignment.recommendation?.quote ?? null);
  const [justification, setJustification] = useState(assignment.recommendation?.justification ?? '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const { criteria, quotes } = assignment;
  const quoteIds = useMemo(() => quotes.map((quote) => quote.id), [quotes]);
  const complete = scoringComplete(draft, quoteIds, criteria);
  const missing = missingScores(draft, quoteIds, criteria);
  const sections = (['technical', 'commercial'] as const).filter((section) => criteria.some((item) => item.section === section));
  const weightOf = (section: 'technical' | 'commercial') => Number(section === 'technical' ? assignment.technical_weight : assignment.commercial_weight);

  const set = (quote: number, criterion: number, field: 'score' | 'comment', value: string) =>
    setDraft((current) => { const key = draftKey(quote, criterion); const previous = current[key] ?? { score: '', comment: '' }; return { ...current, [key]: { ...previous, [field]: value } }; });

  async function saveProgress() {
    setSaving(true); setError(''); setNotice('');
    try {
      onSaved(await committeeMemberApi.saveScores(token, scoresFromDraft(draft, quoteIds, criteria)));
      setNotice('Your scores are saved. You can come back to this link to finish.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your scores could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    if (!complete) { setError(`Score every criterion for every bid first (${missing} missing).`); return; }
    if (decision === 'award' && !recommendedQuote) { setError('Choose the bid you recommend for award.'); return; }
    if (!justification.trim()) { setError('Give the reasons for your recommendation.'); return; }
    setError(''); setConfirming(true);
  }

  async function submit() {
    setSaving(true); setError('');
    try {
      await committeeMemberApi.saveScores(token, scoresFromDraft(draft, quoteIds, criteria));
      onSaved(await committeeMemberApi.submit(token, { decision, quote: decision === 'award' ? recommendedQuote : null, justification: justification.trim() }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your evaluation could not be submitted.');
    } finally {
      setSaving(false); setConfirming(false);
    }
  }

  if (quotes.length === 0) return <Message title="No bids to evaluate">No supplier bids were received for this RFQ. Contact the procurement officer.</Message>;

  return <form className="space-y-4" onSubmit={review} noValidate aria-label="Score the bids">
    <section className={`${card} space-y-1`}><h2 className="m-0 text-base font-bold">Step 2 · Score each bid</h2><p className="m-0 text-sm text-muted">Score every criterion from 0 to 100 and note why. Technical counts {weightOf('technical')}% and commercial {weightOf('commercial')}% of each total. Save as you go; nothing is final until you submit.</p></section>
    {quotes.map((quote) => { const total = weightedTotal(draft, quote.id, criteria, assignment.technical_weight, assignment.commercial_weight); return <section key={quote.id} className={`${card} space-y-4`} aria-label={`Bid from ${quote.supplier_name}`}>
      <header className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="m-0 text-base font-bold">{quote.supplier_name}</h3><p className="mb-0 mt-1 text-xs text-muted">{quote.reference}</p></div><div className="text-right"><strong className="block text-lg">{formatMoney(quote.amount, { currency: quote.currency })}</strong><span className="text-xs text-muted">Your total: <strong className="text-content tabular-nums">{total === null ? '—' : `${total.toFixed(2)} / 100`}</strong></span></div></header>
      <QuoteSummary quote={quote} />
      {sections.map((section) => { const score = sectionScore(draft, quote.id, criteria, section); return <div key={section} className="overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-surface text-xs uppercase text-muted"><tr><th className="px-3 py-2 capitalize">{section} criteria ({weightOf(section)}%)</th><th className="w-28 px-3 py-2">Score 0–100</th><th className="px-3 py-2">Your reasons</th></tr></thead>
        <tbody className="divide-y divide-line">{criteria.filter((item) => item.section === section).map((criterion) => { const entry = draft[draftKey(quote.id, criterion.id)]; const invalid = Boolean(entry?.score) && !validScore(entry!.score); return <tr key={criterion.id} className="align-top">
          <td className="px-3 py-2"><strong className="block">{criterion.name}</strong><span className="text-xs text-muted">{Number(criterion.weight)}% of {section}{criterion.guidance ? ` · ${criterion.guidance}` : ''}</span></td>
          <td className="px-3 py-2"><Input type="number" min="0" max="100" step="1" inputMode="decimal" aria-label={`${criterion.name} score for ${quote.supplier_name}`} aria-invalid={invalid || undefined} value={entry?.score ?? ''} onChange={(event) => set(quote.id, criterion.id, 'score', event.target.value)} className="w-full"/>{invalid && <span className="mt-1 block text-xs text-rose-700 dark:text-rose-300">0 to 100</span>}</td>
          <td className="px-3 py-2"><Input aria-label={`${criterion.name} reasons for ${quote.supplier_name}`} value={entry?.comment ?? ''} onChange={(event) => set(quote.id, criterion.id, 'comment', event.target.value)} className="w-full" maxLength={1000}/></td>
        </tr>; })}</tbody>
        <tfoot className="bg-surface/60"><tr><td className="px-3 py-2 text-right text-xs font-semibold text-muted">Section score</td><td colSpan={2} className="px-3 py-2 font-semibold tabular-nums">{score === null ? '—' : `${score.toFixed(2)} / 100`}</td></tr></tfoot>
      </table></div>; })}
    </section>; })}

    <section className={`${card} space-y-3`} aria-label="Your recommendation">
      <h2 className="m-0 text-base font-bold">Step 3 · Your recommendation</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Decision<Select value={decision} onChange={(event) => setDecision(event.target.value as CommitteeDecision)} className="mt-1.5 w-full"><option value="award">Award</option><option value="rebid">Rebid</option><option value="reject">Reject all bids</option></Select></label>
        {decision === 'award' && <label className="text-sm font-semibold">Recommended bid<Select value={recommendedQuote ?? ''} onChange={(event) => setRecommendedQuote(event.target.value ? Number(event.target.value) : null)} className="mt-1.5 w-full"><option value="">Choose a bid</option>{quotes.map((quote) => <option key={quote.id} value={quote.id}>{quote.supplier_name}</option>)}</Select></label>}
      </div>
      <label className="block text-sm font-semibold" htmlFor="recommendation-reasons">Reasons<Textarea id="recommendation-reasons" rows={3} maxLength={2000} value={justification} onChange={(event) => setJustification(event.target.value)} className="mt-1.5 w-full"/></label>
      {notice && <p role="status" className="m-0 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300"><LuCircleCheck size={15}/>{notice}</p>}
      {error && <p role="alert" className="m-0 flex items-center gap-2 text-sm text-rose-700 dark:text-rose-300"><LuCircleAlert size={15}/>{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3"><span className="text-sm text-muted">{complete ? 'All criteria scored.' : `${missing} score${missing === 1 ? '' : 's'} still to enter.`}</span><div className="flex gap-2"><button type="button" className={secondary} disabled={saving} onClick={() => void saveProgress()}>Save progress</button><button type="submit" className={primary} disabled={saving}>Submit evaluation</button></div></div>
    </section>

    <Dialog open={confirming} onClose={() => setConfirming(false)} size="sm" title="Submit your evaluation?"
      footer={<div className="flex justify-end gap-2"><button type="button" className={secondary} onClick={() => setConfirming(false)}>Keep editing</button><button type="button" className={primary} disabled={saving} onClick={() => void submit()}>{saving ? 'Submitting…' : 'Submit and lock'}</button></div>}>
      <p className="m-0 text-sm">Your scores and recommendation ({decisionLabel[decision]}{decision === 'award' ? `: ${quotes.find((quote) => quote.id === recommendedQuote)?.supplier_name ?? ''}` : ''}) will be locked and sent to the procurement officer. You won’t be able to change them.</p>
    </Dialog>
  </form>;
}

function SubmittedView({ assignment }: { assignment: CommitteeMemberAssignment }) {
  const draft = draftFromScores(assignment.scores);
  const recommendation = assignment.recommendation;
  return <>
    <Message tone="success" title="Your evaluation is submitted and locked"><span className="inline-flex items-center gap-1.5"><LuLock size={14} aria-hidden="true"/>Submitted {formatDateTime(assignment.submitted_at)}. Thank you. Your scores can no longer be changed.</span></Message>
    <section className={`${card} space-y-3`} aria-label="Your submitted scores">
      {recommendation && <p className="m-0 text-sm"><strong>Your recommendation: {decisionLabel[recommendation.decision]}{recommendation.decision === 'award' ? ` · ${assignment.quotes.find((quote) => quote.id === recommendation.quote)?.supplier_name ?? ''}` : ''}.</strong> {recommendation.justification}</p>}
      {assignment.quotes.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-sm"><thead className="bg-surface text-xs uppercase text-muted"><tr><th className="px-3 py-2">Bid</th><th className="px-3 py-2 text-right">Quoted</th><th className="px-3 py-2 text-right">Your total</th></tr></thead><tbody className="divide-y divide-line">{assignment.quotes.map((quote) => { const total = weightedTotal(draft, quote.id, assignment.criteria, assignment.technical_weight, assignment.commercial_weight); return <tr key={quote.id}><td className="px-3 py-2 font-semibold">{quote.supplier_name}</td><td className="px-3 py-2 text-right">{formatMoney(quote.amount, { currency: quote.currency })}</td><td className="px-3 py-2 text-right font-bold tabular-nums">{total === null ? '—' : total.toFixed(2)}</td></tr>; })}</tbody></table></div>}
    </section>
  </>;
}
