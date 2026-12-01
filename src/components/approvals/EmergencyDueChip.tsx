import { emergencyDueState } from '../../utils/emergencyApproval.ts';

export function EmergencyDueChip({ requiredDate }: { requiredDate?: string | null }) {
  const due = emergencyDueState(requiredDate);
  if (!due) return null;

  const toneClass = due.tone === 'overdue'
    ? 'bg-red-900 text-white'
    : due.tone === 'red'
      ? 'bg-red-100 text-red-800'
      : 'bg-amber-100 text-amber-900';

  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ${toneClass}`}>
      {due.label}
    </span>
  );
}
