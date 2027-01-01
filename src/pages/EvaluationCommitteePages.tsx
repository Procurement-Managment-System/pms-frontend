import { useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { LuArrowRight, LuCircleAlert, LuCircleCheck, LuRefreshCw } from 'react-icons/lu';
import {
  committeeErrorCode,
  committeeMemberApi,
  committeeUnavailableMessage,
  committeeUnavailableTitle,
  isCommitteeUnavailable,
  type CommitteeDecision,
  type CommitteeMemberAssignment,
  type CommitteeQuote,
} from '../api/procurement/committee.ts';
import { BidDetailsDrawer } from '../components/procurement/bidEvaluation/BidDetails.tsx';
import { DeclareStep, SuppliersStep } from '../components/procurement/committeeMember/DeclareStep.tsx';
import { MemberShell } from '../components/procurement/committeeMember/MemberShell.tsx';
import { ReviewStep, SubmittedView } from '../components/procurement/committeeMember/ReviewStep.tsx';
import { ScoreGrid } from '../components/procurement/committeeMember/ScoreGrid.tsx';
import { Button, Card } from '../design-system/ui/index.ts';
import { cx } from '../lib/cx.ts';
import { formatDateTime, formatTime } from '../lib/format/index.ts';
import { draftFromScores, draftKey, missingReasons, missingScores, scoresFromDraft, scoringComplete, type DraftScores } from '../lib/procurement/committeeScoring.ts';

const linkProblems: Record<string, { title: string; text: string }> = {
  invalid_link: { title: 'This link is not valid', text: 'Check that you opened the whole link from your invitation email. If it still does not work, ask the procurement officer for a new one.' },
  link_expired: { title: 'This link has expired', text: 'Ask the procurement officer to send you a new link.' },
  link_revoked: { title: 'This link was withdrawn', text: 'The procurement officer removed you from this committee or sent you a newer link. Use the most recent invitation email.' },
};

function Message({ tone = 'info', title, children }: { tone?: 'info' | 'warning'; title: string; children: ReactNode }) {
  return <section role="status" className={cx('rounded-card border p-5', tone === 'warning' ? 'border-warning-border bg-warning-bg text-warning-text' : 'border-line bg-panel')}>
    <h2 className="m-0 text-base font-bold">{title}</h2><div className="mt-2 text-sm">{children}</div>
  </section>;
}

export function EvaluationCommitteeMemberPage({ token }: { token: string }) {
  const [assignment, setAssignment] = useState<CommitteeMemberAssignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<{ title: string; text: string; retry?: boolean } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const unavailable = { title: committeeUnavailableTitle, text: committeeUnavailableMessage, retry: true };
    void committeeMemberApi.get(token, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        // An answer without the assignment's shape means the server did not answer properly.
        if (!data || typeof data !== 'object' || !('solicitation' in data) || !Array.isArray(data.criteria)) setProblem(unavailable);
        else setAssignment(data);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        if (isCommitteeUnavailable(reason)) setProblem(unavailable);
        else setProblem(linkProblems[committeeErrorCode(reason) ?? ''] ?? { title: 'Your evaluation could not be opened', text: reason instanceof Error ? reason.message : 'Please try again in a moment.' });
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token, reloadKey]);

  function retryAssignment() {
    setLoading(true);
    setProblem(null);
    setReloadKey((value) => value + 1);
  }

  if (loading) return <MemberShell><p role="status" className="m-0 text-center text-sm text-muted">Opening your evaluation…</p></MemberShell>;
  if (problem || !assignment) return <MemberShell><Message tone="warning" title={problem?.title ?? 'Your evaluation could not be opened'}>{problem?.text}{problem?.retry && <div className="mt-3"><Button size="sm" variant="outline" iconStart={<LuRefreshCw aria-hidden="true" />} onClick={retryAssignment}>Try again</Button></div>}</Message></MemberShell>;

  const frame: MemberFrame = {
    memberName: assignment.member_name,
    reference: assignment.solicitation.reference,
    title: assignment.solicitation.title || assignment.requisition.title,
    deadline: assignment.deadline,
    deliveryRequirements: assignment.delivery_requirements ?? [assignment.requisition],
  };
  if (assignment.status === 'RECUSED') return <MemberShell {...frame}><Message tone="warning" title="You recused yourself">You declared a conflict of interest{assignment.declaration?.declared_at ? ` on ${formatDateTime(assignment.declaration.declared_at)}` : ''}, so you won’t see or score these bids. The procurement officer has been told. Thank you.</Message></MemberShell>;
  if (assignment.status === 'SUBMITTED') return <MemberShell {...frame} deadline={null}><SubmittedView assignment={assignment} /></MemberShell>;
  if (!assignment.declaration?.declared_at) return <DisclosureFlow key={token} token={token} assignment={assignment} frame={frame} onSaved={setAssignment} onRetry={retryAssignment} />;
  return <ScoringFlow token={token} assignment={assignment} frame={frame} onSaved={setAssignment} />;
}

type MemberFrame = Omit<ComponentProps<typeof MemberShell>, 'children' | 'step' | 'done'>;

function DisclosureFlow({ token, assignment, frame, onSaved, onRetry }: {
  token: string;
  assignment: CommitteeMemberAssignment;
  frame: MemberFrame;
  onSaved: (value: CommitteeMemberAssignment) => void;
  onRetry: () => void;
}) {
  const [declaring, setDeclaring] = useState(false);
  if (declaring) return <MemberShell {...frame} step="declare" done={['suppliers']}>
    <DeclareStep token={token} assignment={assignment} onSaved={onSaved} onBack={() => setDeclaring(false)} />
  </MemberShell>;
  return <MemberShell {...frame} step="suppliers">
    <SuppliersStep bidders={assignment.bidders} onContinue={() => setDeclaring(true)} onRetry={onRetry} />
  </MemberShell>;
}

type SaveState = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved'; at: Date } | { kind: 'error'; message: string };

function ScoringFlow({ token, assignment, frame, onSaved }: { token: string; assignment: CommitteeMemberAssignment; frame: MemberFrame; onSaved: (value: CommitteeMemberAssignment) => void }) {
  const [draft, setDraft] = useState<DraftScores>(() => draftFromScores(assignment.scores));
  const [stage, setStage] = useState<'score' | 'review'>('score');
  const [saveState, setSaveState] = useState<SaveState>({ kind: 'idle' });
  const [viewing, setViewing] = useState<CommitteeQuote | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [gateError, setGateError] = useState('');
  const { criteria, quotes } = assignment;
  const quoteIds = useMemo(() => quotes.map((quote) => quote.id), [quotes]);
  const total = quotes.length * criteria.length;
  const missing = missingScores(draft, quoteIds, criteria);
  const complete = scoringComplete(draft, quoteIds, criteria);
  const unexplained = missingReasons(draft, quoteIds, criteria);
  const edited = useRef(false);

  // Autosave: a short pause after the last change saves the draft. Nothing is final until submitted.
  useEffect(() => {
    if (!edited.current) return;
    const timer = window.setTimeout(() => {
      setSaveState({ kind: 'saving' });
      void committeeMemberApi.saveScores(token, scoresFromDraft(draft, quoteIds, criteria))
        .then(() => setSaveState({ kind: 'saved', at: new Date() }))
        .catch((reason: unknown) => setSaveState({ kind: 'error', message: reason instanceof Error ? reason.message : 'Your scores could not be saved.' }));
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [draft, token, quoteIds, criteria]);

  const change = (quote: number, criterion: number, field: 'score' | 'comment', value: string) => {
    edited.current = true; setGateError('');
    setDraft((current) => { const key = draftKey(quote, criterion); const previous = current[key] ?? { score: '', comment: '' }; return { ...current, [key]: { ...previous, [field]: value } }; });
  };

  async function submit(recommendation: { decision: CommitteeDecision; quote: number | null; justification: string }) {
    setSubmitting(true); setSubmitError('');
    try {
      await committeeMemberApi.saveScores(token, scoresFromDraft(draft, quoteIds, criteria));
      onSaved(await committeeMemberApi.submit(token, recommendation));
    } catch (reason) {
      setSubmitError(reason instanceof Error ? reason.message : 'Your evaluation could not be submitted.');
    } finally {
      setSubmitting(false);
    }
  }

  if (quotes.length === 0) return <MemberShell {...frame} step="score" done={['suppliers', 'declare']}><Message title="No bids to evaluate">No supplier bids were received for this solicitation. Contact the procurement officer.</Message></MemberShell>;

  if (stage === 'review') return <MemberShell {...frame} step="review" done={['suppliers', 'declare', 'score']}>
    <ReviewStep assignment={assignment} draft={draft} saving={submitting} error={submitError} onBack={() => setStage('score')} onSubmit={(value) => void submit(value)} />
  </MemberShell>;

  const scored = total - missing;
  return <MemberShell {...frame} step="score" done={['suppliers', 'declare']}>
    <ScoreGrid assignment={assignment} draft={draft} onChange={change} onViewBid={setViewing} />
    <Card padding="sm" className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 shadow-card">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <strong>{scored} of {total} scored</strong>
        <progress className="h-2 w-40 accent-accent" max={total} value={scored} aria-label="Scores entered" />
        {saveState.kind === 'saving' && <span role="status" className="text-muted">Saving…</span>}
        {saveState.kind === 'saved' && <span role="status" className="flex items-center gap-1.5 text-success-text"><LuCircleCheck aria-hidden="true" />Saved automatically · {formatTime(saveState.at)}</span>}
        {saveState.kind === 'error' && <span role="alert" className="flex items-center gap-1.5 text-danger-text"><LuCircleAlert aria-hidden="true" />{saveState.message}</span>}
      </div>
      <div className="flex items-center gap-3">
        {gateError && <span role="alert" className="text-sm text-danger-text">{gateError}</span>}
        <Button variant={complete && !unexplained ? 'primary' : 'outline'} iconEnd={<LuArrowRight />} onClick={() => !complete ? setGateError(`Score every criterion for every bid first (${missing} missing).`) : unexplained ? setGateError(`Give a reason for every technical score first (${unexplained} missing).`) : setStage('review')}>Review &amp; submit</Button>
      </div>
    </Card>
    <BidDetailsDrawer bid={viewing} requiredDelivery={frame.deliveryRequirements} onClose={() => setViewing(null)} />
  </MemberShell>;
}
