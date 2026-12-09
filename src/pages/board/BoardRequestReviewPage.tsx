import { useEffect, useState } from 'react';
import RequestDetailsPage from '../RequestDetailsPage.tsx';
import {
  boardApi,
  type BoardQueueItem,
  type BoardDecision,
  type BoardDecisionResult,
  type BoardClarification,
  decisionRows,
  type BoardDecisionRow,
} from '../../api/board/board.ts';
import { requisitionsApi } from '../../api/requisitions/requisitions.ts';
import { DecisionHistoryTable } from '../../components/approvals/DecisionHistoryTable.tsx';
import '../../styles/requests/requests.css';
import { Radio, Textarea } from '../../design-system/index.ts';
import './boardApprovals.css';

type Queue = { requestId: number; item: BoardQueueItem | null } | null;
type History = { key: string; rows: BoardDecisionRow[]; error: string } | null;

/**
 * A procurement item as the Board reviews it: the full request (items, budget, supporting
 * documents, workflow), the Board's approve/reject decision while the item is at a Board stage,
 * and every decision recorded on it so far.
 */
export function BoardRequestReviewPage({
  requestId,
  onBack,
}: {
  requestId: number;
  onBack: () => void;
}) {
  const [queue, setQueue] = useState<Queue>(null);
  const [result, setResult] = useState<BoardDecisionResult | null>(null);
  const [vote, setVote] = useState<BoardDecision | ''>('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [voteError, setVoteError] = useState('');
  const [question, setQuestion] = useState('');
  const [questions, setQuestions] = useState<BoardClarification[]>([]);
  const [clarifyOpen, setClarifyOpen] = useState(false);
  async function askQuestion() {
    if (!question.trim() || busy) return;
    setBusy(true); setVoteError('');
    try {
      const entry = await boardApi.clarify(requestId, question.trim());
      setQuestions(old => [entry, ...old]); setQuestion(''); setClarifyOpen(false);
    } catch (error) { setVoteError(error instanceof Error ? error.message : 'Could not send clarification.'); }
    finally { setBusy(false); }
  }
  async function submitVote() {
    if (!vote || busy || (vote === 'rejected' && !comment.trim())) return;
    setBusy(true); setVoteError('');
    try {
      const saved = await boardApi.decide(requestId, vote, comment.trim());
      setResult(saved);
      setRevision(x => x + 1);
    } catch (error) {
      setVoteError(error instanceof Error ? error.message : 'Vote could not be recorded.');
    } finally { setBusy(false); }
  }
  const [revision, setRevision] = useState(0);
  const [history, setHistory] = useState<History>(null);
  const historyKey = `${requestId}:${revision}`;

  // Decisions are offered only while the item is in the Board's queue; otherwise view-only.
  useEffect(() => {
    const controller = new AbortController();
    void boardApi
      .listQueue(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted)
          setQueue({ requestId, item: items.find((item) => item.id === requestId) ?? null });
      })
      .catch(() => {
        if (!controller.signal.aborted) setQueue({ requestId, item: null });
      });
    return () => controller.abort();
  }, [requestId]);

  useEffect(() => {
    const controller = new AbortController();
    const key = `${requestId}:${revision}`;
    void Promise.all([
      requisitionsApi.tracking(requestId, controller.signal),
      // Approval history is limited to current reviewers; the decisions above still show without it.
      requisitionsApi.approvalHistory(requestId, controller.signal).catch(() => null),
    ])
      .then(([tracking, approvalHistory]) => {
        if (!controller.signal.aborted)
          setHistory({
            key,
            rows: decisionRows(requestId, tracking.title, tracking, approvalHistory),
            error: '',
          });
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setHistory({
            key,
            rows: [],
            error:
              reason instanceof Error ? reason.message : 'Decision history could not be loaded.',
          });
      });
    return () => controller.abort();
  }, [requestId, revision]);

  const item = queue?.requestId === requestId ? queue.item : null;
  const reviewable = !result && !!item;
  const currentHistory = history?.key === historyKey ? history : null;

  return (
    <div className="grid gap-6">
      <div className="board-review-columns"><RequestDetailsPage
        requestId={String(requestId)}
        onBack={onBack}
        onEditReturned={() => {}}
        canReview={false}
        canReturn={false}
        sharedRequestAccess
        withoutAuth={false}
        approvalReviewDesign
        backLabel="Board approvals"
      />
      <aside className="board-vote-panel">
        {item && <section className="board-card board-vote-panel"><h2>Board review</h2>
          <p className="text-muted">Votes recorded: {result?.votes_cast ?? item.votes_cast ?? 0} of {item.assigned_count ?? '—'}</p>
          <progress max={item.assigned_count || 1} value={result?.votes_cast ?? item.votes_cast ?? 0}/>
          <p>Majority required: <strong>{item.required_majority ?? '—'}</strong></p>
          <p className="text-muted">Voting deadline: {item.decision_due ?? 'Not set'}</p>
        </section>}
        {reviewable && <section className="board-card board-vote-panel"><h2>Cast your vote</h2>
          <p className="text-muted text-sm">Your vote contributes to the collective decision.</p>
          {([['approved','Approve / Yes'],['rejected','Reject / No'],['abstained','Abstain']] as const).map(([value,label]) =>
            <label key={value}><Radio name="board-vote" checked={vote===value} onChange={()=>setVote(value)} disabled={busy}/>{label}</label>)}
          <label className="sr-only" htmlFor="board-vote-comment">Comment (required for No)</label>
          <Textarea id="board-vote-comment" placeholder="Comment (required for No)" value={comment} onChange={e=>setComment(e.target.value)} disabled={busy}/>
          {voteError && <p role="alert">{voteError}</p>}
          <button type="button" className="board-action" disabled={busy || !vote || (vote==='rejected'&&!comment.trim())} onClick={()=>void submitVote()}>{busy?'Recording…':'Confirm vote'}</button>
          <button className="board-outline" type="button" onClick={()=>setClarifyOpen(x=>!x)} disabled={busy}>Request clarification</button>
          {clarifyOpen && <><Textarea aria-label="Clarification question" value={question} onChange={e=>setQuestion(e.target.value)} placeholder="What additional information do you need?"/><button className="board-action" type="button" disabled={busy || !question.trim()} onClick={()=>void askQuestion()}>Send clarification</button></>}
          {[...questions,...(item?.clarifications ?? [])].map(q=><div key={q.id}><strong>{q.question}</strong><p className="text-muted text-xs">{q.response || 'Awaiting response'}</p></div>)}
          <p className="text-muted text-xs">Your vote is final once recorded. Individual choices remain private while voting is open.</p>
        </section>}
        {result && <section className="board-card"><h2>Vote recorded</h2><p>{result.closed ? `Board outcome: ${result.outcome}` : 'Awaiting collective Board outcome'}</p><p className="text-muted text-xs">Receipt: {result.receipt}</p></section>}
      </aside></div>
      <section aria-labelledby="board-decision-history-title" className="grid gap-3">
        <div>
          <h2 id="board-decision-history-title" className="text-lg font-semibold">
            Approval decisions and comments
          </h2>
          <p className="text-sm text-muted">
            Every decision recorded on this request, newest first. Board decisions are marked.
          </p>
        </div>
        <DecisionHistoryTable
          label="Approval decisions"
          rows={currentHistory?.rows ?? []}
          loading={!currentHistory}
          error={currentHistory?.error || null}
          onRetry={() => setRevision((value) => value + 1)}
          showRequest={false}
          emptyDescription="Decisions appear here as each approval stage acts on the request."
        />
      </section>
    </div>
  );
}
