import { LuSearch } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

const pendingStatus = {
  pending: 3,
  inProgress: 2,
  complete: 5,
  completion: 61,
};
const periodBars = [14, 21, 17, 28, 23, 25] as const;
const workflowProgress = 60;
const workflowTicks = Array.from({ length: 11 }, (_, index) => {
  const angle = ((-160 + index * 14) * Math.PI) / 180;
  const innerRadius = 30;
  const outerRadius = 39;
  return {
    x1: 50 + innerRadius * Math.cos(angle),
    y1: 49 + innerRadius * Math.sin(angle),
    x2: 50 + outerRadius * Math.cos(angle),
    y2: 49 + outerRadius * Math.sin(angle),
    complete: index < 7,
  };
});

export function BudgetHolderApproveRequestPage() {
  const { pending, inProgress, complete, completion } = pendingStatus;

  return (
    <DashboardPageLayout
      eyebrow="Budget Holder / Approval request"
      title="Approve request"
      description="Approve and route the request to the next authorized approver."
      className="budget-approve-request-page"
      controls={
        <label className="flex h-9 w-full items-center gap-2 rounded-md border border-line bg-panel px-3 text-muted sm:w-56">
          <LuSearch size={13} aria-hidden="true" />
          <span className="sr-only">Search anything</span>
          <input
            className="min-w-0 flex-1 border-0 bg-transparent text-xs text-content outline-none"
            placeholder="Search anything"
          />
        </label>
      }
    >
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        <section className="budget-approval-summary-card rounded-xl border border-line bg-panel px-4 py-3">
          <h2 className="mb-2 text-[10px] font-semibold">Pending status</h2>
          <div className="flex items-center gap-3">
            <div
              className="grid size-12 shrink-0 place-items-center rounded-full"
              style={{
                background: 'conic-gradient(#9a72dd 0 30%, #eb8e6b 30% 50%, #b8becb 50% 100%)',
              }}
              role="img"
              aria-label={`${completion}% complete`}
            >
              <span className="grid size-10 place-items-center rounded-full bg-panel text-[10px] font-bold">
                {completion}%
              </span>
            </div>
            <ul className="m-0 grid w-full list-none gap-1 p-0 text-[9px] text-muted">
              <li className="flex items-center justify-between gap-3">
                <span><i className="mr-1.5 inline-block size-1.5 rounded-full bg-violet-400" />Pending</span>
                <strong className="text-content">{pending}</strong>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span><i className="mr-1.5 inline-block size-1.5 rounded-full bg-orange-400" />In progress</span>
                <strong className="text-content">{inProgress}</strong>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span><i className="mr-1.5 inline-block size-1.5 rounded-full bg-slate-400" />Complete</span>
                <strong className="text-content">{complete}</strong>
              </li>
            </ul>
          </div>
        </section>
        <section className="budget-approval-summary-card rounded-xl border border-line bg-panel px-4 py-3">
          <h2 className="mb-2 text-[10px] font-semibold">Current period</h2>
          <div className="flex min-h-10 items-end justify-between gap-2">
            <div className="flex min-w-0 flex-col items-start gap-[3px]">
              <strong className="text-[17px] font-bold leading-none">FY 2026</strong>
              <span className="text-[9px] leading-tight text-muted">View workflow details</span>
            </div>
            <div className="flex h-[30px] shrink-0 items-end gap-[6px]" aria-hidden="true">
              {periodBars.map((height, index) => (
                <span
                  key={index}
                  className={`w-[11px] rounded-[3px] ${index === periodBars.length - 1 ? 'bg-[#4a84af]' : 'bg-[#d7e4f1]'}`}
                  style={{ height }}
                />
              ))}
            </div>
          </div>
        </section>
        <section className="budget-approval-summary-card rounded-xl border border-line bg-panel px-4 py-3">
          <h2 className="mb-2 text-[10px] font-semibold">Workflow progress</h2>
          <div className="return-correction-workflow-content">
            <span className="return-correction-workflow-step">Budget availability · current step</span>
            <svg
              className="return-correction-workflow-gauge"
              viewBox="0 0 100 56"
              role="img"
              aria-label={`Workflow ${workflowProgress}% complete`}
            >
              {workflowTicks.map((tick, index) => (
                <line
                  key={index}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  className={tick.complete ? 'is-complete' : ''}
                />
              ))}
              <text className="return-correction-workflow-value" x="50" y="43">{workflowProgress}%</text>
              <text className="return-correction-workflow-caption" x="50" y="51">complete</text>
            </svg>
            <strong className="return-correction-workflow-state">ACTIVE</strong>
          </div>
        </section>
      </div>
    </DashboardPageLayout>
  );
}
