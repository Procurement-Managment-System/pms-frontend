import { useEffect, useState } from 'react';
import { LuEye, LuUserCheck } from 'react-icons/lu';
import { boardInvitationsApi, type MyBoardInvitations } from '../../api/board/boardInvitations.ts';
import { Button } from '../../design-system/ui/index.ts';
import { formatDate } from '../../lib/format/index.ts';

/**
 * Shown to someone the CFO invited to review specific requests for the Board: who invited them,
 * which request, and a button to open it. Board members who were not invited see nothing.
 */
export function BoardInvitationBanner({ onReviewRequest }: { onReviewRequest: (id: number) => void }) {
  const [data, setData] = useState<MyBoardInvitations | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    boardInvitationsApi
      .mine(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch(() => undefined); // the banner is optional; the queue still works without it
    return () => controller.abort();
  }, []);

  if (!data?.invited_only || !Array.isArray(data.invitations)) return null;
  const latest = data.invitations[0];
  if (!latest) return null;
  const others = data.invitations.length - 1;

  return (
    <section
      className="mb-4 flex flex-wrap items-center gap-3 rounded-card border border-brand-200 bg-accent-soft px-4 py-3"
      aria-label="Board invitation"
    >
      <LuUserCheck className="shrink-0 text-accent" size={22} aria-hidden="true" />
      <div className="min-w-0 flex-1 text-sm">
        <strong className="block">
          {latest.invited_by || 'The CFO'} invited you to review {latest.request.reference} ·{' '}
          {latest.request.title}
        </strong>
        <span className="text-muted">
          {latest.decision_due ? `A decision is needed by ${formatDate(latest.decision_due)}. ` : ''}
          You can only see the requests you were invited to
          {others > 0 ? ` (${others + 1} in total)` : ''}.
        </span>
      </div>
      <Button iconStart={<LuEye />} onClick={() => onReviewRequest(latest.request.id)}>
        Review request
      </Button>
    </section>
  );
}
