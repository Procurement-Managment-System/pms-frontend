import { useEffect, useMemo, useState } from 'react';
import { LuRefreshCw, LuSearch } from 'react-icons/lu';
import { DashboardPageLayout } from '../../components/layout/DashboardPageLayout.tsx';
import { DecisionHistoryTable } from '../../components/approvals/DecisionHistoryTable.tsx';
import { boardApi, decisionRows, type BoardDecisionRow } from '../../api/board/board.ts';
import { requisitionsApi } from '../../api/requisitions/requisitions.ts';
import { Button, Input, Switch } from '../../design-system/ui/index.ts';

type Load = { key: number; rows: BoardDecisionRow[]; count: number; error: string } | null;

async function rowsForRequest(id: number, signal?: AbortSignal) {
  const [tracking, history] = await Promise.all([
    requisitionsApi.tracking(id, signal),
    requisitionsApi.approvalHistory(id, signal).catch(() => null),
  ]);
  return decisionRows(id, tracking.title, tracking, history);
}

/**
 * Traceability for Board procurement decisions. Covers the items in the Board's queue, and any
 * other request looked up by its number (a decided item leaves the queue, and the backend does not
 * yet list the Board's past decisions or open its audit log to Board members).
 */
export function BoardAuditTrailPage({
  onOpenRequest,
}: {
  onOpenRequest: (requestId: number) => void;
}) {
  const [revision, setRevision] = useState(0);
  const [queueLoad, setQueueLoad] = useState<Load>(null);
  const [lookupId, setLookupId] = useState('');
  const [lookup, setLookup] = useState<{
    id: number;
    rows: BoardDecisionRow[];
    error: string;
    busy: boolean;
  } | null>(null);
  const [boardOnly, setBoardOnly] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const key = revision;
    void (async () => {
      try {
        const queue = await boardApi.listQueue(controller.signal);
        const rows: BoardDecisionRow[] = [];
        for (let start = 0; start < queue.length; start += 6) {
          const batch = await Promise.all(
            queue
              .slice(start, start + 6)
              .map((item) =>
                rowsForRequest(item.id, controller.signal).catch(() => [] as BoardDecisionRow[]),
              ),
          );
          rows.push(...batch.flat());
        }
        if (!controller.signal.aborted) setQueueLoad({ key, rows, count: queue.length, error: '' });
      } catch (reason) {
        if (!controller.signal.aborted)
          setQueueLoad({
            key,
            rows: [],
            count: 0,
            error:
              reason instanceof Error ? reason.message : 'The Board queue could not be loaded.',
          });
      }
    })();
    return () => controller.abort();
  }, [revision]);

  async function findRequest() {
    const id = Number(lookupId.trim());
    if (!Number.isSafeInteger(id) || id < 1) {
      setLookup({ id: 0, rows: [], error: 'Enter a valid request number.', busy: false });
      return;
    }
    setLookup({ id, rows: [], error: '', busy: true });
    try {
      setLookup({ id, rows: await rowsForRequest(id), error: '', busy: false });
    } catch (reason) {
      setLookup({
        id,
        rows: [],
        error: reason instanceof Error ? reason.message : 'This request could not be loaded.',
        busy: false,
      });
    }
  }

  const current = queueLoad?.key === revision ? queueLoad : null;
  const queueRows = useMemo(
    () => (current?.rows ?? []).filter((row) => !boardOnly || row.board),
    [current, boardOnly],
  );
  const lookupRows = (lookup?.rows ?? []).filter((row) => !boardOnly || row.board);

  return (
    <DashboardPageLayout
      eyebrow="Board / Audit trail"
      title="Board audit trail"
      description="Decisions, reasons and comments recorded on procurement items that reached the Board."
      controls={
        <Button
          variant="outline"
          size="sm"
          onClick={() => setRevision((value) => value + 1)}
          disabled={!current}
        >
          <LuRefreshCw aria-hidden="true" /> Refresh
        </Button>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Switch
          checked={boardOnly}
          onCheckedChange={setBoardOnly}
          label="Show Board decisions only"
        />
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void findRequest();
          }}
        >
          <Input
            aria-label="Request number"
            inputMode="numeric"
            value={lookupId}
            onChange={(event) => setLookupId(event.target.value)}
            placeholder="Request number, e.g. 42"
          />
          <Button type="submit" variant="secondary" disabled={!lookupId.trim() || lookup?.busy}>
            <LuSearch aria-hidden="true" /> Look up request
          </Button>
        </form>
      </div>

      {lookup && (
        <section aria-labelledby="board-audit-lookup-title" className="grid gap-3">
          <h2 id="board-audit-lookup-title" className="text-lg font-semibold">
            {lookup.id ? `Request REQ-${String(lookup.id).padStart(4, '0')}` : 'Request lookup'}
          </h2>
          <DecisionHistoryTable
            label="Decisions on the request looked up"
            rows={lookupRows}
            loading={lookup.busy}
            error={lookup.error || null}
            onOpenRequest={onOpenRequest}
            emptyTitle={
              boardOnly
                ? 'No Board decisions on this request'
                : 'No decisions recorded on this request'
            }
          />
        </section>
      )}

      <section aria-labelledby="board-audit-queue-title" className="grid gap-3">
        <div>
          <h2 id="board-audit-queue-title" className="text-lg font-semibold">
            Items in the Board queue
          </h2>
          <p className="text-sm text-muted">
            {current && !current.error
              ? `${current.count} ${current.count === 1 ? 'item is' : 'items are'} awaiting the Board. Earlier decisions on them are listed, newest first.`
              : 'Decisions recorded on items awaiting the Board.'}
          </p>
        </div>
        <DecisionHistoryTable
          label="Decisions on items in the Board queue"
          rows={queueRows}
          loading={!current}
          error={current?.error || null}
          onRetry={() => setRevision((value) => value + 1)}
          onOpenRequest={onOpenRequest}
          emptyTitle={boardOnly ? 'No Board decisions recorded' : 'No decisions recorded yet'}
          emptyDescription="Decided items leave the Board queue. Look up a request by its number to see its full history."
        />
      </section>
    </DashboardPageLayout>
  );
}
