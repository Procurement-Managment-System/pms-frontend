import { LuCheck } from 'react-icons/lu';
import { cx } from '../../../lib/cx.ts';
import { nextDocumentWords, type NextDocument } from '../../../utils/nextDocument.ts';

export type AwardStage = 'choose' | 'finalize' | 'order';

const stages: { id: AwardStage; label: string; done: string; current: string; waiting: string }[] =
  [
    {
      id: 'choose',
      label: 'Draft saved',
      done: 'Winner chosen',
      current: 'Choose the winner',
      waiting: '',
    },
    {
      id: 'finalize',
      label: 'Finalize',
      done: 'Suppliers notified',
      current: 'Notify the suppliers',
      waiting: 'Notify the suppliers',
    },
    {
      id: 'order',
      label: '',
      done: 'Prepared',
      current: 'Ready to prepare',
      waiting: 'Unlocks after finalizing',
    },
  ];

/** Where the award stands: draft saved, finalized, then the contract or purchase order. */
export function AwardProgress({ stage, next = 'PURCHASE_ORDER' }: { stage: AwardStage; next?: NextDocument }) {
  const at = stages.findIndex((item) => item.id === stage);
  return (
    <ol
      aria-label="Award progress"
      className="m-0 flex min-w-0 list-none items-center gap-2 rounded-xl border border-line bg-surface p-3 sm:gap-3 sm:px-4"
    >
      {stages.map((item, index) => {
        const state = index < at ? 'done' : index === at ? 'current' : 'waiting';
        const label = item.id === 'choose' && state === 'current' ? 'Choose winner' : item.id === 'order' ? nextDocumentWords[next].stage : item.label;
        return (
          <li
            key={item.id}
            aria-current={state === 'current' ? 'step' : undefined}
            className="contents"
          >
            {index > 0 && (
              <span
                aria-hidden="true"
                className={cx(
                  'h-0.5 min-w-2 flex-1 rounded',
                  index <= at ? 'bg-success-border' : 'bg-line',
                )}
              />
            )}
            <span className="flex items-center gap-2 whitespace-nowrap">
              <span
                aria-hidden="true"
                className={cx(
                  'grid h-6 w-6 flex-none place-items-center rounded-full text-xs font-bold',
                  state === 'done' && 'bg-success-bg text-success-text',
                  state === 'current' && 'bg-accent text-white ring-4 ring-accent-soft',
                  state === 'waiting' && 'border border-line text-muted',
                )}
              >
                {state === 'done' ? <LuCheck size={13} /> : index + 1}
              </span>
              <span
                className={cx(
                  'text-xs font-semibold sm:text-sm',
                  // On phones only the current step is named; the others show their dot or tick.
                  state !== 'current' && 'sr-only sm:not-sr-only',
                  state === 'done' && 'text-success-text',
                  state === 'current' && 'font-bold text-accent-ink',
                  state === 'waiting' && 'text-muted',
                )}
              >
                {label}
                <span className="sr-only">
                  {' '}
                  (
                  {state === 'done' ? 'done' : state === 'current' ? 'current step' : 'not started'}
                  )
                </span>
                <small className="mt-0.5 hidden text-xs font-medium text-muted md:block">
                  {item[state]}
                </small>
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
