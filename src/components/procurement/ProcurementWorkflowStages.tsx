import { LuCheck } from 'react-icons/lu';
import type { Navigate } from '../../types';

const procurementWorkflowStages = [
  { label: 'Requisition', page: 'Requisitions' },
  { label: 'Method', page: 'Requisitions' },
  { label: 'Sourcing', page: 'Sourcing & RFQs' },
  { label: 'Quotations', page: 'Requisitions:Quotations' },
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
                ? 'bg-[#2fa8d8] text-[#102a43] hover:bg-[#2497c5]'
                : complete
                  ? 'bg-[#704cf3] text-white hover:bg-[#5d3de0]'
                  : 'bg-table text-muted hover:bg-surface hover:text-content'
            }`}
          >
            <span className="grid size-3 shrink-0 place-items-center" aria-hidden="true">
              {(active || complete) && <LuCheck size={11} />}
            </span>
            {label}
          </button>
        );
      })}
    </nav>
  );
}
