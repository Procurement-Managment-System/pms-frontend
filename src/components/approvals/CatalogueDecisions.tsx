import { useRef, useState } from 'react';
import { ApiError } from '../../api/client.ts';
import {
  claimCatalogueApproval,
  claimCatalogueReview,
  decideCatalogueWork,
  type CatalogueDecision,
} from '../../api/requisitions/catalogueWorkflow.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { Button, Card } from '../../design-system/index.ts';
import { emitToast } from '../../hooks/useToast.ts';
import { formatMoney } from '../../lib/format/index.ts';
import { lineAmountText, requisitionLinesTotal } from '../../utils/requisitionAmounts.ts';
import { catalogueWorkItems, type CatalogueWorkItem } from '../../utils/catalogueDecisions.ts';
import { RequestDecisionDialog } from './RequestDecisionDialog.tsx';

const CHANGED = 'This request has changed. Check the latest version before deciding.';
const saved: Record<CatalogueDecision, string> = {
  approve: 'Approval saved.',
  return: 'Items sent back for changes.',
  reject: 'Items rejected.',
};

function confirmation(item: CatalogueWorkItem) {
  if (item.kind === 'review') return 'Confirm that these items are correct and complete.';
  if (item.kind === 'group') return 'Confirm that you want to approve these items.';
  return 'Confirm that you want to approve the whole request.';
}

function reasonText(item: CatalogueWorkItem, decision: CatalogueDecision) {
  const scope = item.kind === 'higher' ? 'This applies to every item still in this request. ' : '';
  return decision === 'return'
    ? `${scope}Explain what the requester needs to change.`
    : `${scope}Explain why. A rejection is final.`;
}

/** Claim, approve, return and reject controls for catalogue requests. Empty when there is nothing to do. */
export function CatalogueDecisions({
  record,
  onChanged,
}: {
  record: RequisitionRecord;
  onChanged?: () => void;
}) {
  const [target, setTarget] = useState<{
    item: CatalogueWorkItem;
    decision: CatalogueDecision;
  } | null>(null);
  const [claiming, setClaiming] = useState('');
  const [error, setError] = useState('');
  const pending = useRef(false);
  const items = catalogueWorkItems(record.catalogue_workflow);
  const budget = record.prices_hidden ? null : record.catalogue_workflow?.budget;
  if (!items.length) return null;

  async function claim(item: CatalogueWorkItem) {
    if (pending.current) return;
    pending.current = true;
    setClaiming(item.key);
    setError('');
    try {
      if (item.kind === 'group') await claimCatalogueApproval(item.id);
      else await claimCatalogueReview(item.id);
      emitToast(`${item.kind === 'group' ? 'Approval' : 'Review'} claimed. You can now decide it.`);
      onChanged?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : `Could not claim this ${item.kind === 'group' ? 'approval' : 'review'}.`);
      if (reason instanceof ApiError && reason.status === 409) onChanged?.();
    } finally {
      pending.current = false;
      setClaiming('');
    }
  }

  async function decide(reason: string) {
    if (!target) return;
    const { item, decision } = target;
    try {
      await decideCatalogueWork(item.kind, item.id, item.revision, decision, reason);
      emitToast(saved[decision]);
    } catch (cause) {
      // Someone else acted first: show the current state instead of retrying an old decision.
      if (!(cause instanceof ApiError && cause.status === 409)) throw cause;
      emitToast(CHANGED, 'error');
    }
    onChanged?.();
  }

  return (
    <Card as="section" padding="sm" aria-label="Your decision">
      <h2 className="m-0 text-lg font-semibold">Your decision</h2>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger-text">
          {error}
        </p>
      )}
      {budget && items.some((item) => item.kind !== 'review') && (
        <p role="note" className="mt-2 rounded-lg border border-line bg-surface p-3 text-sm">
          <strong>Budget: {budget.name || 'School or shop budget'}</strong>
          <span className="block">
            This request {formatMoney(requisitionLinesTotal(record.items) ?? 0)} · Budget {formatMoney(budget.amount)} ·{' '}
            <span className={Number(budget.available) < 0 ? 'font-semibold text-danger-text' : 'font-semibold'}>
              {Number(budget.available) < 0 ? 'Over budget by ' + formatMoney(String(-Number(budget.available))) : 'Left after this request ' + formatMoney(budget.available)}
            </span>
          </span>
        </p>
      )}
      <div className="mt-3 grid gap-3">
        {items.map((item) => {
          const lines = record.items.filter((line) => !item.lineIds || item.lineIds.includes(line.id));
          const total = requisitionLinesTotal(lines);
          return (
          <article key={item.key} className="rounded-lg border border-line p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="m-0 font-semibold">{item.title}</h3>
              {/* The value of these lines, whether or not a budget reserved it. */}
              {!record.prices_hidden && <strong className="text-sm">{total == null ? 'Value not set' : formatMoney(total)}</strong>}
            </div>
            <ul className="mt-2 list-disc pl-5 text-sm">
              {lines
                .map((line) => (
                  <li key={line.id}>
                    {line.item_name || line.catalogue_item_name} · {line.quantity} {line.unit}{record.prices_hidden ? '' : ` · ${lineAmountText(line)}`}
                    {line.purpose && <span className="block">Intended use: {line.purpose}</span>}
                    {line.notes && (
                      <span className="block whitespace-pre-wrap text-muted">{line.notes}</span>
                    )}
                  </li>
                ))}
            </ul>
            {item.requiredApprovals > 1 && (
              <p className="mt-2 text-sm text-muted">
                {item.requiredApprovals} approvals are needed at this stage.
              </p>
            )}
            {item.needsClaim ? (
              <>
                <p className="mt-2 text-sm text-muted">
                  {item.kind === 'group'
                    ? 'Claim this approval first so other approvers know you are handling it.'
                    : 'Claim this review first so other reviewers know you are handling it.'}
                </p>
                <Button
                  className="mt-3"
                  size="sm"
                  disabled={Boolean(claiming)}
                  onClick={() => void claim(item)}
                >
                  {claiming === item.key ? 'Claiming…' : item.kind === 'group' ? 'Claim approval' : 'Claim review'}
                </Button>
              </>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setTarget({ item, decision: 'approve' })}>
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setTarget({ item, decision: 'return' })}
                >
                  Send back
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setTarget({ item, decision: 'reject' })}
                >
                  Reject
                </Button>
              </div>
            )}
          </article>
          );
        })}
      </div>
      {target && (
        <RequestDecisionDialog
          decision={target.decision}
          title={
            { approve: 'Approve', return: 'Send back for changes', reject: 'Reject' }[
              target.decision
            ]
          }
          confirmationText={confirmation(target.item)}
          reasonOptions={
            target.decision === 'approve'
              ? undefined
              : {
                  label: 'Reason',
                  minLength: 1,
                  maxLength: 10000,
                  description: reasonText(target.item, target.decision),
                }
          }
          onClose={() => setTarget(null)}
          onConfirm={decide}
        />
      )}
    </Card>
  );
}
