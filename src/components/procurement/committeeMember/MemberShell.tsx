import { Fragment, type ReactNode } from 'react';
import { LuCheck, LuClock, LuLock, LuTruck } from 'react-icons/lu';
import type { CommitteeDeliveryRequirement } from '../../../api/procurement/committee.ts';
import { BrandLogo } from '../../brand/BrandLogo.tsx';
import { Avatar } from '../../../design-system/ui/index.ts';
import { cx } from '../../../lib/cx.ts';
import { formatDate, formatDateTime } from '../../../lib/format/index.ts';
import { dueLabel } from '../../../lib/procurement/committeeScoring.ts';

export type MemberStep = 'suppliers' | 'declare' | 'score' | 'review';
const steps: Array<{ value: MemberStep; label: string }> = [
  { value: 'suppliers', label: 'Suppliers' },
  { value: 'declare', label: 'Declare' },
  { value: 'score', label: 'Score' },
  { value: 'review', label: 'Review & submit' },
];

export interface MemberShellProps {
  memberName?: string;
  /** "EVALUATION COMMITTEE · RFQ-0088" line and the page title; omitted while loading or for a link problem. */
  reference?: string;
  title?: string;
  deadline?: string | null;
  deliveryRequirements?: CommitteeDeliveryRequirement[];
  /** The current step; omitted on pages without the step bar (recused, link problems). */
  step?: MemberStep;
  done?: MemberStep[];
  children: ReactNode;
}

/** Header and page share this width, so the logo and the member's name line up with the content. */
const column = 'mx-auto w-full max-w-5xl';

/** The committee member's page frame: the same white bar and logo as the app, without its sidebar. */
export function MemberShell({ memberName, reference, title, deadline, deliveryRequirements = [], step, done = [], children }: MemberShellProps) {
  const due = deadline ? dueLabel(deadline) : null;
  return <div className="public-light-page min-h-screen">
    <header className="border-b border-line bg-panel px-4 sm:px-6">
      <div className={cx(column, 'flex items-center justify-between gap-4 py-3')}>
        <div className="flex items-center gap-3"><BrandLogo className="size-9" decorative /><span><strong className="block text-base font-bold leading-tight">GreenHill</strong><span className="block text-xs font-semibold uppercase tracking-widest text-muted">Procurement</span></span></div>
        {memberName && <div className="flex items-center gap-3 text-right"><span className="hidden sm:block"><span className="block text-sm font-semibold">{memberName}</span><span className="block text-xs text-muted">Committee member</span></span><Avatar name={memberName} size="sm" className="bg-accent-soft text-accent-ink" /></div>}
      </div>
    </header>
    {/* The cap sits on an inner div: a shared rule gives every <main> max-width: 100%. */}
    <main className="px-4 py-6 sm:px-6 sm:py-8"><div className={cx(column, 'space-y-4')}>
      {title && <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0"><p className="m-0 text-xs font-bold uppercase tracking-widest text-accent">Evaluation committee{reference ? ` · ${reference}` : ''}</p><h1 className="m-0 mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1></div>
        {deadline && due && <span className={cx('inline-flex items-center gap-2 rounded-pill border px-3 py-1.5 text-sm', due === 'Past due' ? 'border-danger-border bg-danger-bg text-danger-text' : 'border-warning-border bg-warning-bg text-warning-text')}>
          <LuClock aria-hidden="true" /><strong>{due}</strong><span>· {formatDateTime(deadline)}</span>
        </span>}
      </div>}
      {deliveryRequirements.length > 0 && (
        <section aria-label="Requested delivery" className="flex items-start gap-3 rounded-card border border-line bg-panel px-4 py-3">
          <LuTruck className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <div className="min-w-0 text-sm">
            <h2 className="m-0 text-sm font-semibold">Required delivery date</h2>
            <ul className="m-0 list-none p-0">
              {deliveryRequirements.map((item) => (
                <li key={item.id} className="mt-1 flex flex-wrap items-baseline gap-x-2">
                  {deliveryRequirements.length > 1 && <span className="text-muted">{item.title}</span>}
                  <strong>{formatDate(item.required_date, { missing: 'Not specified' })}</strong>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      {step && <nav aria-label="Your steps" className="rounded-card border border-line bg-panel px-4 py-3">
        <ol className="mt-0 flex list-none flex-wrap items-center gap-3 p-0">
          {steps.map((item, index) => {
            const isDone = done.includes(item.value) && item.value !== step;
            const current = item.value === step;
            return <Fragment key={item.value}>
              {index > 0 && <li aria-hidden="true" className="h-px w-8 bg-line" />}
              <li aria-current={current ? 'step' : undefined} className="flex items-center gap-2 text-sm">
                <span className={cx('grid size-6 place-items-center rounded-pill border text-xs font-bold', current ? 'border-accent bg-accent text-white' : isDone ? 'border-success-border bg-success-bg text-success-text' : 'border-line text-muted')}>{isDone ? <LuCheck aria-label="Done" /> : index + 1}</span>
                <span className={current ? 'font-semibold text-accent-ink' : 'text-muted'}>{item.label}</span>
              </li>
            </Fragment>;
          })}
        </ol>
      </nav>}
      {children}
      <p className="m-0 flex items-center justify-center gap-1.5 text-center text-xs text-muted"><LuLock aria-hidden="true" />This link is personal to you. Please don’t forward it.</p>
    </div></main>
  </div>;
}
