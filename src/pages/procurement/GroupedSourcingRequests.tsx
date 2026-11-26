import { useState } from 'react';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import type { SolicitationRecord } from '../../api/procurement/solicitations.ts';
import { Button, SearchableSelect } from '../../design-system/index.ts';
import { availableSourcingRequests, sourcingGroup, ungroupedKey } from '../../utils/sourcingGroups.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import { formatMoney } from '../../lib/format/index.ts';
import { requisitionAmount } from '../../lib/requisitions/index.ts';

export function GroupedSourcingRequests({ records, documents, search, onCreate }: {
  records: RequisitionRecord[];
  documents: SolicitationRecord[];
  search: string;
  onCreate: (kind: 'RFQ' | 'RFP', ids: number[]) => void;
}) {
  const [assignments, setAssignments] = useState<Record<number, string>>({});
  const [active, setActive] = useState('');
  const available = availableSourcingRequests(records, documents);
  const groups = new Map<string, { label: string; records: RequisitionRecord[] }>();
  for (const record of available) {
    const original = sourcingGroup(record);
    groups.set(original.key, { label: original.label, records: [] });
  }
  for (const record of available) {
    const original = sourcingGroup(record);
    const key = assignments[record.id] || original.key;
    if (!groups.has(original.key)) groups.set(original.key, { label: original.label, records: [] });
    if (!groups.has(key)) groups.set(key, { label: key === ungroupedKey ? 'Ungrouped' : key, records: [] });
    groups.get(key)!.records.push(record);
  }
  const currentKey = groups.has(active) ? active : groups.keys().next().value || '';
  const current = groups.get(currentKey);
  const members = current?.records || [];
  const visible = members.filter((record) => `${requestCode(record.id)} ${record.title} ${record.department_name || ''}`
    .toLowerCase().includes(search.trim().toLowerCase()));
  const others = available.filter((record) => !members.some((member) => member.id === record.id));
  const move = (id: number, key: string) => setAssignments((previous) => ({ ...previous, [id]: key }));

  if (!available.length) return <p className="m-0 p-6 text-xs text-muted">No approved requests awaiting sourcing.</p>;
  return <div className="p-4 sm:p-5">
    <div className="flex flex-wrap gap-2" aria-label="Request categories">
      {[...groups].map(([key, group]) => <button key={key} type="button" aria-pressed={currentKey === key}
        onClick={() => setActive(key)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${currentKey === key ? 'border-accent-soft-border bg-accent-soft text-accent-ink' : 'border-line bg-panel text-muted'}`}>
        {group.label} ({group.records.length})
      </button>)}
    </div>
    <div className="my-4 flex flex-wrap items-end justify-between gap-3">
      <label className="block w-full text-xs text-muted sm:max-w-sm">Add request
        <SearchableSelect aria-label="Add request to group" value="" onChange={(event) => {
          if (event.target.value) move(Number(event.target.value), currentKey);
        }}>
          <option value="">Choose request</option>
          {others.map((record) => <option key={record.id} value={record.id}>{requestCode(record.id)} · {record.title} · {sourcingGroup(record).label}</option>)}
        </SearchableSelect>
      </label>
      <div className="flex gap-2">
        <Button disabled={!members.length} onClick={() => onCreate('RFQ', members.map((record) => record.id))}>Create RFQ</Button>
        <Button variant="outline" disabled={!members.length} onClick={() => onCreate('RFP', members.map((record) => record.id))}>Create RFP</Button>
      </div>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse text-left text-xs">
        <thead className="bg-table text-muted"><tr>{['Requisition', 'Department', 'Estimate', 'Action'].map((heading) =>
          <th key={heading} className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wide">{heading}</th>)}</tr></thead>
        <tbody>{visible.map((record) => <tr key={record.id} className="border-t border-line text-content hover:bg-surface/70">
          <td className="px-4 py-3"><strong className="block">{record.title}</strong><span className="text-muted">{requestCode(record.id)}</span></td>
          <td className="px-4 py-3">{record.department_name || '—'}</td>
          <td className="px-4 py-3">{formatMoney(requisitionAmount(record))}</td>
          <td className="px-4 py-3">{currentKey !== ungroupedKey && <Button variant="ghost" onClick={() => move(record.id, ungroupedKey)} aria-label={`Remove ${requestCode(record.id)} from group`}>Remove</Button>}</td>
        </tr>)}
        {!visible.length && <tr><td colSpan={4} className="px-4 py-6 text-muted">No requests in this group.</td></tr>}</tbody>
      </table>
    </div>
    <p className="mb-0 mt-3 text-xs text-muted">{members.length} requests in this group. Removed requests stay under Ungrouped.</p>
  </div>;
}
