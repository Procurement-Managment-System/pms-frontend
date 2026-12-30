import { Fragment } from 'react';
import { LuCheck } from 'react-icons/lu';
import { cx } from '../../../lib/cx.ts';
import { evaluationSteps, type EvaluationStep } from '../../../lib/procurement/officerEvaluation.ts';

export interface WorkspaceStepsProps {
  committee: boolean;
  current: EvaluationStep;
  /** Steps already finished: shown with a tick. */
  done: EvaluationStep[];
  /** One short line under each step's name ("3 received", "Locked"). */
  states: Partial<Record<EvaluationStep, string>>;
  onSelect: (step: EvaluationStep) => void;
}

/** The evaluation workflow. */
export function WorkspaceSteps({ committee, current, done, states, onSelect }: WorkspaceStepsProps) {
  return <nav aria-label="Evaluation steps" className="rounded-card border border-line bg-panel px-4 py-3 shadow-card">
    <ol className="mt-0 flex list-none items-center gap-3 overflow-x-auto p-0">
      {evaluationSteps.map((step, index) => {
        const isDone = done.includes(step.value) && step.value !== current;
        const isCurrent = step.value === current;
        return <Fragment key={step.value}>
          {index > 0 && <li aria-hidden="true" className={cx('h-0.5 min-w-6 flex-1 rounded-pill', done.includes(evaluationSteps[index - 1].value) ? 'bg-success-border' : 'bg-line')} />}
          <li className="shrink-0">
            <button type="button" onClick={() => onSelect(step.value)} aria-current={isCurrent ? 'step' : undefined}
              className="flex items-center gap-2.5 rounded-control p-1 text-left focus-visible:outline-2 focus-visible:outline-brand-500">
              <span className={cx('grid size-7 shrink-0 place-items-center rounded-pill border text-xs font-bold',
                isCurrent ? 'border-accent bg-accent text-white ring-4 ring-accent-soft' : isDone ? 'border-success-border bg-success-bg text-success-text' : 'border-line bg-panel text-muted')}>
                {isDone ? <LuCheck size={14} aria-label="Done" /> : index + 1}
              </span>
              <span>
                <span className={cx('block text-sm', isCurrent ? 'font-bold text-accent-ink' : isDone ? 'font-semibold text-content' : 'font-semibold text-muted')}>{step.value === 'score' && committee ? 'Committee' : step.label}</span>
                <span className="block text-xs text-muted">{states[step.value] ?? '—'}</span>
              </span>
            </button>
          </li>
        </Fragment>;
      })}
    </ol>
  </nav>;
}
