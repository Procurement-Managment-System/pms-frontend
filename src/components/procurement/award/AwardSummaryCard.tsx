import type { ReactNode } from 'react';
import { LuCheck } from 'react-icons/lu';
import type { AwardRecord } from '../../../api/procurement/awards.ts';
import type {
  BidEvaluationRecord,
  SupplierQuoteRecord,
} from '../../../api/procurement/evaluations.ts';
import { Badge } from '../../../design-system/ui/index.ts';
import { cx } from '../../../lib/cx.ts';
import { formatDate, formatDateTime, formatMoney } from '../../../lib/format/index.ts';
import { awardFacts, initials } from './awardFacts.ts';

/** One award as a card: the supplier, its status, the figures, the justification and one action. */
export function AwardSummaryCard({
  award,
  quotes,
  evaluations,
  solicitationReference,
  note,
  action,
}: {
  award: AwardRecord;
  quotes: SupplierQuoteRecord[];
  evaluations: BidEvaluationRecord[];
  solicitationReference: string;
  /** The line beside the action, saying what the action does or what has happened. */
  note: ReactNode;
  action: ReactNode;
}) {
  const final = award.status === 'FINALIZED';
  const facts = awardFacts(award, quotes, evaluations);
  const tiles = [
    ['Award amount', facts.amount],
    ['Evaluation score', facts.score],
    ['Price rank', facts.rank],
    ['Evaluated by', facts.evaluator],
  ];
  return (
    <article
      aria-label={`${final ? 'Final award' : 'Draft award'} ${award.reference}`}
      className={cx(
        'overflow-hidden rounded-xl border-2',
        final ? 'border-success-border bg-success-bg/40' : 'border-accent',
      )}
    >
      <div className="flex flex-col gap-3 px-4 pt-4 sm:flex-row sm:items-start sm:justify-between sm:px-5 sm:pt-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <span
            aria-hidden="true"
            className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-accent-soft text-sm font-bold text-accent-ink"
          >
            {initials(facts.supplier)}
          </span>
          <div className="min-w-0">
            <h4 className="m-0 text-base font-bold text-content">{facts.supplier}</h4>
            <p className="m-0 mt-0.5 text-xs text-muted">
              {award.reference} · {solicitationReference} ·{' '}
              {final
                ? `Finalized ${formatDateTime(award.finalized_at)}`
                : `Drafted ${formatDate(award.awarded_at)}`}
            </p>
          </div>
        </div>
        {final ? (
          <Badge tone="success" icon={<LuCheck aria-hidden="true" />} className="self-start">
            Final award
          </Badge>
        ) : award.budget_revision_status === 'PENDING' ? (
          <Badge tone="warning" className="self-start">
            Above approved amount · waiting for Finance
          </Badge>
        ) : award.budget_revision_status === 'REJECTED' ? (
          <Badge tone="danger" className="self-start">
            Higher amount rejected by Finance
          </Badge>
        ) : (
          <Badge tone="warning" className="self-start">
            Draft · suppliers not told yet
          </Badge>
        )}
      </div>
      {!final && award.budget_revision_status && award.budget_revision_status !== 'NOT_REQUIRED' && (
        <p role="status" className="m-0 px-4 pt-3 text-xs text-muted sm:px-5">
          {award.budget_revision_status === 'PENDING'
            ? `This award (${formatMoney(award.budget_revision_amount)}) is above the approved ${formatMoney(award.approved_amount)}. Finance must approve the higher amount before you can finalize it.`
            : award.budget_revision_status === 'APPROVED'
              ? `Finance approved the higher amount${award.budget_revision_decided_by_name ? ` (${award.budget_revision_decided_by_name})` : ''}. You can finalize the award.`
              : `Finance rejected the higher amount: ${award.budget_revision_note || 'no reason given'}. Revise the request or choose another quotation.`}
        </p>
      )}
      <dl className="m-0 grid grid-cols-2 gap-3 p-4 sm:p-5 lg:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-lg border border-line bg-surface px-3.5 py-3">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="m-0 mt-1 break-words text-sm font-bold text-content">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mx-4 mb-4 border-l-4 border-accent-soft-border bg-surface px-3.5 py-3 sm:mx-5 sm:mb-5">
        <p className="m-0 text-xs font-semibold text-muted">Justification</p>
        <p className="m-0 mt-1 whitespace-pre-wrap text-sm text-content">{award.justification}</p>
      </div>
      <div
        className={cx(
          'flex flex-col gap-3 border-t px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5',
          final ? 'border-success-border' : 'border-line bg-surface',
        )}
      >
        <p className="m-0 flex items-center gap-2 text-xs text-muted">{note}</p>
        {action}
      </div>
    </article>
  );
}
