import { useState } from 'react';
import { LuArrowRight, LuLock, LuPlus, LuTrash2 } from 'react-icons/lu';
import { Badge, Button, Card, IconButton, Input } from '../../../design-system/ui/index.ts';
import { cx } from '../../../lib/cx.ts';
import {
  groupWeightTotal,
  newCriterion,
  officerCriteriaProblems,
  type CriteriaGroup,
  type OfficerCriteria,
  type OfficerCriterion,
} from '../../../lib/procurement/officerEvaluation.ts';

export interface CriteriaStepProps {
  criteria: OfficerCriteria;
  /** Locked once the first score is entered, so every bid is scored against the same criteria. */
  locked: boolean;
  onChange: (criteria: OfficerCriteria) => void;
  onContinue: () => void;
}

const groups: Array<{ group: CriteriaGroup; label: string; weightKey: 'technicalWeight' | 'financialWeight' }> = [
  { group: 'technical', label: 'Technical', weightKey: 'technicalWeight' },
  { group: 'financial', label: 'Financial', weightKey: 'financialWeight' },
];
const row = 'grid grid-cols-12 items-center gap-3 px-4 py-2.5';

/** Step 2: one criteria table for the requisition, set once and used for every bid. */
export function CriteriaStep({ criteria, locked, onChange, onContinue }: CriteriaStepProps) {
  const [problems, setProblems] = useState<string[]>([]);
  const update = (key: string, field: keyof OfficerCriterion, value: string) =>
    onChange({ ...criteria, rows: criteria.rows.map((item) => item.key === key ? { ...item, [field]: value } : item) });
  const groupsTotal = Number(criteria.technicalWeight || 0) + Number(criteria.financialWeight || 0);

  function save() {
    const found = officerCriteriaProblems(criteria);
    setProblems(found);
    if (!found.length) onContinue();
  }

  return <Card as="section" aria-labelledby="criteria-heading" className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 id="criteria-heading" className="m-0 text-base font-bold">Criteria and weights</h2><p className="mb-0 mt-1 text-sm text-muted">Use the criteria agreed for this tender. Each group, and the two groups together, must add up to 100%.</p></div>
      {locked && <Badge tone="neutral" icon={<LuLock />}>Criteria locked</Badge>}
    </div>

    <div className="overflow-hidden rounded-card border border-line">
      <div className={cx(row, 'bg-table text-xs font-semibold uppercase tracking-wide text-muted')} aria-hidden="true">
        <span className="col-span-5">Criterion</span><span className="col-span-5">Guidance for scorers</span><span className="col-span-2">Weight</span>
      </div>
      {groups.map(({ group, label, weightKey }) => {
        const rows = criteria.rows.filter((item) => item.group === group);
        const total = groupWeightTotal(criteria, group);
        const balanced = Math.abs(total - 100) < 0.001;
        return <fieldset key={group} className="m-0 border-0 border-t border-line p-0" disabled={locked}>
          <legend className="sr-only">{label} criteria</legend>
          <div className={cx(row, 'bg-surface')}>
            <strong className="col-span-10 text-sm">{label}</strong>
            <label className="col-span-2 flex items-center gap-2 text-xs font-semibold text-accent-ink">Group
              <Input size="sm" type="number" min="0" max="100" aria-label={`${label} group weight (%)`} value={criteria[weightKey]} onChange={(event) => onChange({ ...criteria, [weightKey]: event.target.value })} />%
            </label>
          </div>
          {rows.map((item, index) => <div key={item.key} className={cx(row, 'border-t border-line')}>
            <div className="col-span-5 space-y-1">
              <Input size="sm" aria-label={`${label} criterion ${index + 1}`} placeholder="e.g. Meets the specification" value={item.name} onChange={(event) => update(item.key, 'name', event.target.value)} />
              {item.auto && <Badge tone="info">Scored automatically</Badge>}
            </div>
            <div className="col-span-5">{item.auto ? <span className="text-sm text-muted">{item.guidance}</span>
              : <Input size="sm" aria-label={`Guidance for ${label.toLowerCase()} criterion ${index + 1}`} placeholder="What a high score means (optional)" value={item.guidance} onChange={(event) => update(item.key, 'guidance', event.target.value)} />}</div>
            <div className="col-span-2 flex items-center gap-1.5">
              <Input size="sm" type="number" min="0" max="100" aria-label={`Weight of ${label.toLowerCase()} criterion ${index + 1} (%)`} value={item.weight} onChange={(event) => update(item.key, 'weight', event.target.value)} />
              <span className="text-xs text-muted">%</span>
              {!item.auto && <IconButton size="sm" variant="ghost" aria-label={`Remove ${label.toLowerCase()} criterion ${index + 1}`} icon={<LuTrash2 />} onClick={() => onChange({ ...criteria, rows: criteria.rows.filter((other) => other.key !== item.key) })} />}
            </div>
          </div>)}
          <div className={cx(row, 'border-t border-line')}>
            <div className="col-span-8"><Button variant="ghost" size="sm" iconStart={<LuPlus />} onClick={() => onChange({ ...criteria, rows: [...criteria.rows, newCriterion(group)] })}>Add {label.toLowerCase()} criterion</Button></div>
            <div className="col-span-4 text-right">{rows.length > 0 && <Badge tone={balanced ? 'success' : 'warning'}>{label} = {Number(total.toFixed(2))}%</Badge>}</div>
          </div>
        </fieldset>;
      })}
    </div>

    {problems.length > 0 && <ul role="alert" className="mt-0 list-disc space-y-1 pl-5 text-sm text-danger-text">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      <p className="m-0 text-xs text-muted">Groups total {Number(groupsTotal.toFixed(2))}%{Math.abs(groupsTotal - 100) < 0.001 ? ' ✓' : ''} · Locks when the first score is entered. Kept in this browser until you save the evaluation.</p>
      <Button iconEnd={<LuArrowRight />} onClick={save}>{locked ? 'Continue' : 'Save and continue'}</Button>
    </div>
  </Card>;
}
