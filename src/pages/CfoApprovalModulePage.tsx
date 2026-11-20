import { LuBuilding2, LuChevronRight, LuCircleCheck } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

interface CfoApprovalModulePageProps {
  onOpenSchoolApprovals: () => void;
  onOpenApprovalQueue: () => void;
}

const approvalChoices = [
  {
    label: 'School approvals',
    description: 'Review school submissions and approve or reject them.',
    icon: LuBuilding2,
    action: 'onOpenSchoolApprovals' as const,
  },
  {
    label: 'Approval queue',
    description: 'Review requisitions waiting for an executive decision.',
    icon: LuCircleCheck,
    action: 'onOpenApprovalQueue' as const,
  },
];

export function CfoApprovalModulePage({
  onOpenSchoolApprovals,
  onOpenApprovalQueue,
}: CfoApprovalModulePageProps) {
  const actions = { onOpenSchoolApprovals, onOpenApprovalQueue };

  return (
    <DashboardPageLayout
      eyebrow="Home / Executive"
      title="Approval"
      description="Choose an approval workspace to continue."
      className="cfo-approval-module"
    >
      <div className="grid gap-4 md:grid-cols-2" aria-label="Approval workspaces">
        {approvalChoices.map(({ label, description, icon: Icon, action }) => (
          <button
            key={label}
            type="button"
            onClick={actions[action]}
            className="group flex min-h-36 items-center gap-4 rounded-lg border border-line bg-panel p-5 text-left transition hover:border-accent hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-surface text-accent">
              <Icon size={22} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block text-base font-semibold text-content">{label}</strong>
              <span className="mt-1 block text-sm text-muted">{description}</span>
            </span>
            <LuChevronRight
              className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
              size={18}
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </DashboardPageLayout>
  );
}
