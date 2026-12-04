import { useState } from 'react';
import type { RequisitionRecord } from '../../../api/requisitions/requisitions.ts';
import { Badge, Button, DataTable, FilterPills, SearchInput, type DataTableColumn } from '../../../design-system/index.ts';
import type { NextStep } from '../../../lib/procurement/officerEvaluation.ts';
import { requestCode } from '../../../utils/recordCodes.ts';

export interface StartListProps {
  requisitions: RequisitionRecord[];
  loading: boolean;
  bidCount: (requisition: number) => number | null;
  nextStep: (requisition: number) => NextStep;
  onOpen: (requisition: RequisitionRecord, step: NextStep) => void;
}

type Filter = 'mine' | 'waiting' | 'done' | 'all';

/** The approved requisitions, each with the one thing that happens next. */
export function StartList({ requisitions, loading, bidCount, nextStep, onOpen }: StartListProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('mine');
  const counts = { mine: 0, waiting: 0, done: 0 };
  requisitions.forEach((item) => { counts[nextStep(item.id).group] += 1; });
  const term = search.trim().toLowerCase();
  const rows = requisitions.filter((item) =>
    (filter === 'all' || nextStep(item.id).group === filter)
    && `${requestCode(item.id)} ${item.title} ${item.category ?? ''}`.toLowerCase().includes(term));

  const columns: DataTableColumn<RequisitionRecord>[] = [
    { key: 'code', header: 'Requisition', className: 'whitespace-nowrap', cell: (item) => <strong className="font-semibold text-accent">{requestCode(item.id)}</strong> },
    { key: 'title', header: 'Title', cell: (item) => <strong className="font-semibold">{item.title}</strong> },
    { key: 'category', header: 'Category', hideBelow: 'lg', cell: (item) => <span className="text-muted">{item.category || '—'}</span> },
    { key: 'bids', header: 'Bids', className: 'whitespace-nowrap', cell: (item) => { const count = bidCount(item.id); return count === null ? '—' : `${count} ${count === 1 ? 'bid' : 'bids'}`; } },
    { key: 'next', header: 'Next step', cell: (item) => { const step = nextStep(item.id); return <Badge tone={step.tone}>{step.label}</Badge>; } },
    { key: 'action', header: <span className="sr-only">Action</span>, align: 'end', cell: (item) => {
      const step = nextStep(item.id);
      const label = step.group !== 'mine' ? 'View' : step.step === 'bids' ? 'Start' : 'Continue';
      return <Button size="sm" variant={step.group === 'mine' ? 'primary' : 'outline'} onClick={(event) => { event.stopPropagation(); onOpen(item, step); }} aria-label={`${label} ${requestCode(item.id)}`}>{label}</Button>;
    } },
  ];

  return <DataTable
    label="Approved requisitions"
    title="Ready for evaluation"
    countLabel={`${requisitions.length} approved`}
    toolbar={<div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <SearchInput value={search} onValueChange={setSearch} placeholder="Search by number, title or category" aria-label="Search approved requisitions" className="lg:max-w-md" />
      <FilterPills label="Show requisitions" value={filter} onValueChange={(value) => setFilter(value as Filter)} options={[
        { value: 'mine', label: 'Needs me', count: counts.mine },
        { value: 'waiting', label: 'Waiting', count: counts.waiting },
        { value: 'done', label: 'Done', count: counts.done },
        { value: 'all', label: 'All', count: requisitions.length },
      ]} />
    </div>}
    columns={columns}
    rows={rows}
    rowKey={(item) => item.id}
    loading={loading}
    activeRow={{ activeKey: null, onActivate: (item) => onOpen(item, nextStep(item.id)) }}
    empty={requisitions.length
      ? { title: 'Nothing here', description: term ? 'Try a different number, title or category.' : 'Choose another filter to see the other requisitions.' }
      : { title: 'No approved requisitions', description: 'Approved requests appear here when they are ready for evaluation.' }}
  />;
}
