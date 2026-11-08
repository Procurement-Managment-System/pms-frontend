import { LuCheck } from 'react-icons/lu';
import type { Navigate } from '../../types';

const procurementWorkflowStages = [
  { label: 'Requisition', page: 'Requisitions' },
  { label: 'Method', page: 'Requisitions' },
  { label: 'Sourcing', page: 'Sourcing & RFQs' },
  { label: 'Quotations', page: 'Supplier Quotations' },
  { label: 'Evaluation', page: 'Supplier Evaluation' },
  { label: 'Committee', page: 'Bid Evaluation' },
  { label: 'Award', page: 'Bid Evaluation' },
  { label: 'PO', page: 'Purchase Orders' },
  { label: 'Delivery', page: 'Purchase Order Tracking' },
  { label: 'GRN', page: 'Purchase Order Tracking' },
] as const;

export function ProcurementWorkflowStages({
  activeLabel,
  navigate,
  onStageClick,
}: {
  activeLabel: (typeof procurementWorkflowStages)[number]['label'];
  navigate: Navigate;
  onStageClick?: (label: string, page: string) => void;
}) {
  const activeIndex = procurementWorkflowStages.findIndex((stage) => stage.label === activeLabel);

  return (
    <nav className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Procurement workflow stages">
      {procurementWorkflowStages.map(({ label, page }, index) => {
        const active = label === activeLabel;
        const complete = index < activeIndex;
        return (
          <button
            key={label}
            type="button"
            aria-current={active ? 'step' : undefined}
            onClick={() => (onStageClick ? onStageClick(label, page) : navigate(page))}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-[10px] font-semibold transition-colors ${
              active
                ? 'bg-[#2aa4dd] text-[#171b2b]'
                : complete
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20'
                  : 'bg-table text-muted hover:bg-surface hover:text-content'
            }`}
          >
            {complete && <LuCheck size={11} aria-hidden="true" />}
            {label}
          </button>
        );
      })}
    </nav>
  );
}
