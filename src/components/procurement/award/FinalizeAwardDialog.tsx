import { useState } from 'react';
import {
  LuAward,
  LuBanknote,
  LuChartColumn,
  LuCheck,
  LuTriangleAlert,
  LuUsers,
} from 'react-icons/lu';
import type { AwardRecord } from '../../../api/procurement/awards.ts';
import { nextDocumentWords, type NextDocument } from '../../../utils/nextDocument.ts';
import type {
  BidEvaluationRecord,
  SupplierQuoteRecord,
} from '../../../api/procurement/evaluations.ts';
import { Dialog } from '../../../design-system/ui/index.ts';
import { awardFacts } from './awardFacts.ts';

/**
 * Confirms finalizing an award. Laid out like the Approve Requisition dialog: a summary of what
 * is being confirmed, what happens next, then Cancel and a green confirm button.
 */
export function FinalizeAwardDialog({
  award,
  quotes,
  evaluations,
  solicitationReference,
  busy,
  error,
  onCancel,
  onConfirm,
  next = 'PURCHASE_ORDER',
  choices = [],
}: {
  next?: NextDocument;
  /** When more than one, Procurement picks the one document the award leads to. */
  choices?: Array<'PURCHASE_ORDER' | 'CONTRACT'>;
  award: AwardRecord | null;
  quotes: SupplierQuoteRecord[];
  evaluations: BidEvaluationRecord[];
  solicitationReference: string;
  busy: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: (award: AwardRecord, document?: 'PURCHASE_ORDER' | 'CONTRACT') => void;
}) {
  const [chosenDocument, setChosenDocument] = useState<'PURCHASE_ORDER' | 'CONTRACT'>(
    choices.includes(next as 'PURCHASE_ORDER' | 'CONTRACT') ? (next as 'PURCHASE_ORDER' | 'CONTRACT') : choices[0] ?? 'PURCHASE_ORDER');
  const shown: NextDocument = choices.length ? chosenDocument : next;
  const facts = award ? awardFacts(award, quotes, evaluations) : null;
  const others = award ? quotes.filter((quote) => quote.id !== award.winning_quote).length : 0;
  const cancel = () => {
    if (!busy) onCancel();
  };
  return (
    <Dialog
      open={award !== null}
      onClose={cancel}
      size="md"
      title="Finalize Award"
      description="Confirm the winning supplier for this requisition."
      closeLabel="Close finalize award"
      closeOnBackdrop={!busy}
      footer={
        <>
          <button
            type="button"
            onClick={cancel}
            disabled={busy}
            className="min-w-24 rounded-lg border border-line bg-panel px-5 py-2.5 text-sm font-semibold text-content hover:bg-surface disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => award && onConfirm(award, choices.length ? chosenDocument : undefined)}
            disabled={busy}
            className="inline-flex min-w-30 items-center justify-center gap-2 rounded-lg bg-success-strong px-5 py-2.5 text-sm font-semibold text-white hover:bg-success-strong-hover disabled:opacity-50"
          >
            <LuCheck size={16} aria-hidden="true" />
            {busy ? 'Finalizing…' : 'Finalize award'}
          </button>
        </>
      }
    >
      {award && facts && (
        <>
          <section aria-label="Award summary" className="rounded-xl border border-line px-4">
            <div className="flex items-center gap-4 py-4">
              <span className="grid h-12 w-12 flex-none place-items-center rounded-xl bg-accent-soft text-accent-ink">
                <LuAward size={22} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="m-0 text-base font-bold break-words text-content">{facts.supplier}</p>
                <p className="m-0 mt-1 text-xs text-muted">
                  {award.reference} · {solicitationReference}
                </p>
              </div>
              <span className="flex-none self-start rounded-full bg-warning-bg px-3 py-1 text-xs font-semibold text-warning-text">
                Draft
              </span>
            </div>
            <dl className="m-0 grid grid-cols-1 gap-3 border-t border-line py-4 text-sm sm:grid-cols-3 sm:gap-0">
              <div className="min-w-0 sm:pr-4">
                <dt className="text-xs text-muted">Award amount</dt>
                <dd className="m-0 mt-1.5 flex items-center gap-2 font-semibold">
                  <LuBanknote size={16} className="flex-none text-muted" aria-hidden="true" />
                  {facts.amount}
                </dd>
              </div>
              <div className="min-w-0 sm:border-l sm:border-line sm:px-4">
                <dt className="text-xs text-muted">Evaluation score</dt>
                <dd className="m-0 mt-1.5 flex items-center gap-2 font-semibold">
                  <LuChartColumn size={16} className="flex-none text-muted" aria-hidden="true" />
                  {facts.score}
                </dd>
              </div>
              <div className="min-w-0 sm:border-l sm:border-line sm:pl-4">
                <dt className="text-xs text-muted">Other bids</dt>
                <dd className="m-0 mt-1.5 flex items-center gap-2 font-semibold">
                  <LuUsers size={16} className="flex-none text-muted" aria-hidden="true" />
                  {others}
                </dd>
              </div>
            </dl>
          </section>
          {choices.length > 1 && (
            <fieldset className="m-0 mt-5 rounded-xl border border-line p-4">
              <legend className="px-1 text-sm font-bold text-content">Follow with one document</legend>
              <p className="m-0 mb-2 text-xs text-muted">It covers every item on the award. A purchase order suits goods such as books; a contract suits works and services such as construction.</p>
              {choices.map((choice) => (
                <label key={choice} className="flex items-center gap-2 py-1 text-sm text-content">
                  <input type="radio" name="next-document" value={choice} checked={chosenDocument === choice}
                    disabled={busy} onChange={() => setChosenDocument(choice)} />
                  {nextDocumentWords[choice].stage}
                </label>
              ))}
            </fieldset>
          )}
          <h3 className="m-0 mt-5 text-sm font-bold text-content">What happens next</h3>
          <ul className="m-0 mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>{facts.supplier} is told they won.</li>
            {others > 0 && (
              <li>
                The other {others === 1 ? 'supplier is' : `${others} suppliers are`} told they
                weren’t selected.
              </li>
            )}
            <li>{`${nextDocumentWords[shown].sentence.charAt(0).toUpperCase()}${nextDocumentWords[shown].sentence.slice(1)}`} can then be prepared.</li>
          </ul>
          <p className="m-0 mt-4 flex items-center gap-2 text-sm font-semibold text-warning-text">
            <LuTriangleAlert size={16} aria-hidden="true" />
            This can’t be undone.
          </p>
          {error && (
            <p role="alert" className="m-0 mt-3 text-sm text-rose-600 dark:text-rose-300">
              {error}
            </p>
          )}
        </>
      )}
    </Dialog>
  );
}
