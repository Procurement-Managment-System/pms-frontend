import { useEffect, useState } from 'react';
import RequestDetailsPage from '../RequestDetailsPage.tsx';
import {
  boardApi,
  boardDecisions,
  decisionRows,
  type BoardDecisionRow,
} from '../../api/board/board.ts';
import { requisitionsApi } from '../../api/requisitions/requisitions.ts';
import { DecisionHistoryTable } from '../../components/approvals/DecisionHistoryTable.tsx';
import '../../styles/requests/requests.css';

type Queue = { requestId: number; inQueue: boolean } | null;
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
  const [decided, setDecided] = useState(false);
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
          setQueue({ requestId, inQueue: items.some((item) => item.id === requestId) });
      })
      .catch(() => {
        if (!controller.signal.aborted) setQueue({ requestId, inQueue: false });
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

  const reviewable = !decided && queue?.requestId === requestId && queue.inQueue;
  const currentHistory = history?.key === historyKey ? history : null;

  return (
    <div className="grid gap-6">
      <RequestDetailsPage
        requestId={String(requestId)}
        onBack={onBack}
        onEditReturned={() => {}}
        canReview
        canReturn={false}
        sharedRequestAccess
        withoutAuth={false}
        approvalReviewDesign
        backLabel="Board approvals"
        decisionOverride={{
          reviewable,
          approve: boardDecisions.approve,
          reject: boardDecisions.reject,
        }}
        onDecisionSaved={() => {
          setDecided(true);
          setRevision((value) => value + 1);
        }}
      />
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
