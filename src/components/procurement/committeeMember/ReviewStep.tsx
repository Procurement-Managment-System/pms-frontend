import { useState } from 'react';
import { LuArrowLeft, LuCircleCheck, LuLock } from 'react-icons/lu';
import type { CommitteeDecision, CommitteeMemberAssignment } from '../../../api/procurement/committee.ts';
import { Badge, Button, Card, Textarea } from '../../../design-system/ui/index.ts';
import { cx } from '../../../lib/cx.ts';
import { formatDateTime, formatMoney } from '../../../lib/format/index.ts';
import { decisionLabel, draftFromScores, memberRanking, type DraftScores } from '../../../lib/procurement/committeeScoring.ts';
import { deliveryLabel } from '../../../lib/procurement/bidFacts.ts';
import { ChoiceCards } from '../bidEvaluation/ChoiceCards.tsx';

export interface ReviewStepProps {
  assignment: CommitteeMemberAssignment;
  draft: DraftScores;
  saving: boolean;
  error: string;
  onBack: () => void;
  onSubmit: (recommendation: { decision: CommitteeDecision; quote: number | null; justification: string }) => void;
}

type Choice = 'top' | 'other' | 'rebid' | 'reject';

/** Step 3: the member's ranking, the recommendation and the final submit, on a page of its own. */
export function ReviewStep({ assignment, draft, saving, error, onBack, onSubmit }: ReviewStepProps) {
  const ranking = memberRanking(assignment, draft);
  const top = ranking[0]?.quote ?? null;
  const saved = assignment.recommendation;
  const [choice, setChoice] = useState<Choice>(saved ? (saved.decision !== 'award' ? saved.decision : saved.quote === top?.id ? 'top' : 'other') : 'top');
  const [picked, setPicked] = useState<number | null>(saved?.decision === 'award' ? saved.quote : top?.id ?? null);
  const [justification, setJustification] = useState(saved?.justification ?? '');
  const [problem, setProblem] = useState('');
  const recommended = choice === 'top' ? top?.id ?? null : choice === 'other' ? picked : null;

  function submit() {
    if ((choice === 'top' || choice === 'other') && !recommended) { setProblem('Choose the bid you recommend for award.'); return; }
    if (!justification.trim()) { setProblem('Give the reasons for your recommendation.'); return; }
    setProblem('');
    onSubmit({ decision: choice === 'top' || choice === 'other' ? 'award' : choice, quote: recommended, justification: justification.trim() });
  }

  return <Card as="section" aria-labelledby="ranking-heading" className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 id="ranking-heading" className="m-0 text-lg font-bold">Your ranking</h2><p className="mb-0 mt-1 text-sm text-muted">From your scores. All {assignment.criteria.length * assignment.quotes.length} scores entered ✓</p></div>
      <Button variant="ghost" iconStart={<LuArrowLeft />} onClick={onBack}>Back to scores</Button>
    </div>
    <ol className="mt-0 space-y-2 p-0">
      {ranking.map(({ quote, total }, index) => {
        const isRecommended = quote.id === recommended;
        return <li key={quote.id} className={cx('flex list-none items-center gap-4 rounded-card border p-3', isRecommended ? 'border-accent bg-accent-soft' : 'border-line')}>
          <span className={cx('grid size-9 shrink-0 place-items-center rounded-pill text-sm font-bold', index === 0 ? 'bg-accent text-white' : 'bg-surface text-muted')}>{index + 1}</span>
          <span className="min-w-0 flex-1"><strong className="block text-sm">{quote.supplier_name}</strong><span className="text-xs text-muted">{formatMoney(quote.amount, { currency: quote.currency })} · {deliveryLabel(quote)}</span></span>
          {isRecommended && <Badge tone="success">Recommended</Badge>}
          <strong className="text-xl tabular-nums">{total === null ? '—' : total.toFixed(2)}</strong>
        </li>;
      })}
    </ol>

    <div className="space-y-3">
      <h3 className="m-0 text-sm font-bold">Your recommendation</h3>
      <ChoiceCards label="Your recommendation" columnsClassName="sm:grid-cols-2 lg:grid-cols-4" value={choice} onValueChange={(value) => { setChoice(value); setProblem(''); }} options={[
        { value: 'top', title: top ? `Award to ${top.supplier_name}` : 'Award to the top bid', description: 'Your highest score' },
        { value: 'other', title: 'Award to another bid', description: 'Say why below' },
        { value: 'rebid', title: 'Rebid', description: 'Run the RFQ again' },
        { value: 'reject', title: 'Reject all', description: 'None is acceptable' },
      ]} />
      {choice === 'other' && <ChoiceCards label="Bid to award" columnsClassName="sm:grid-cols-3" value={picked === null ? null : String(picked)} onValueChange={(value) => setPicked(Number(value))}
        options={assignment.quotes.filter((quote) => quote.id !== top?.id).map((quote) => ({ value: String(quote.id), title: quote.supplier_name, description: formatMoney(quote.amount, { currency: quote.currency }) }))} />}
      <label className="block text-sm font-semibold" htmlFor="recommendation-reasons">Why? <span className="font-normal text-muted">(shared with the procurement officer)</span>
        <Textarea id="recommendation-reasons" rows={3} maxLength={2000} value={justification} onChange={(event) => setJustification(event.target.value)} className="mt-1.5 w-full" />
      </label>
    </div>
    {(problem || error) && <p role="alert" className="m-0 text-sm text-danger-text">{problem || error}</p>}
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      <p className="m-0 flex max-w-xl items-start gap-2 text-xs text-muted"><LuLock aria-hidden="true" className="mt-0.5 shrink-0" />Once you submit, your scores and recommendation are locked and sent to the procurement officer. You won’t be able to change them.</p>
      <Button loading={saving} onClick={submit}>Submit and lock</Button>
    </div>
  </Card>;
}

/** The thank-you page: what was sent, and that it is locked. */
export function SubmittedView({ assignment }: { assignment: CommitteeMemberAssignment }) {
  const ranking = memberRanking(assignment, draftFromScores(assignment.scores));
  const recommendation = assignment.recommendation;
  const recommendedName = recommendation?.decision === 'award' ? assignment.quotes.find((quote) => quote.id === recommendation.quote)?.supplier_name : null;
  return <div className="flex justify-center py-4 sm:py-8">
    <Card as="section" aria-labelledby="thanks-heading" className="w-full max-w-xl space-y-5 text-center sm:px-10 sm:py-9">
      <span aria-hidden="true" className="mx-auto mt-1 grid size-16 place-items-center rounded-pill bg-success-bg text-3xl text-success-text ring-8 ring-success-bg/50"><LuCircleCheck /></span>
      <div className="space-y-2">
        <h2 id="thanks-heading" className="m-0 text-2xl font-bold tracking-tight">Evaluation submitted</h2>
        <p className="mx-auto m-0 max-w-sm text-sm text-muted">Sent to the procurement officer{assignment.submitted_at ? ` on ${formatDateTime(assignment.submitted_at)}` : ''}. Your scores can no longer be changed.</p>
        <div className="pt-1"><Badge tone="success" icon={<LuLock />}>Locked</Badge></div>
      </div>
      {(recommendation || ranking.length > 0) && <div className="overflow-hidden rounded-card border border-line text-left">
        {recommendation && <div className="space-y-0.5 border-b border-line bg-surface px-4 py-3 text-sm">
          <span className="block text-xs text-muted">Your recommendation</span>
          <strong className="block">{decisionLabel[recommendation.decision]}{recommendedName ? ` · ${recommendedName}` : ''}</strong>
          {recommendation.justification && <span className="block text-muted">{recommendation.justification}</span>}
        </div>}
        {ranking.length > 0 && <ol className="m-0 divide-y divide-line p-0" aria-label="Your submitted totals">
          {ranking.map(({ quote, total }, index) => <li key={quote.id} className="flex list-none items-center justify-between gap-3 px-4 py-2.5 text-sm">
            <span className="min-w-0"><span className="mr-2 font-bold text-muted">{index + 1}</span><strong>{quote.supplier_name}</strong><span className="ml-2 text-xs text-muted">{formatMoney(quote.amount, { currency: quote.currency })}</span></span>
            <strong className="tabular-nums">{total === null ? '—' : total.toFixed(2)}</strong>
          </li>)}
        </ol>}
      </div>}
      <p className="m-0 text-xs text-muted">You can close this page. The procurement officer will be in touch if anything else is needed.</p>
    </Card>
  </div>;
}
