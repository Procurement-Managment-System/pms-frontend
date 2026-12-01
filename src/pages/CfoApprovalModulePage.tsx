import { useState } from 'react';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { CfoApprovalQueuePage } from './CfoApprovalQueuePage.tsx';
import { CfoSchoolApprovalsPage } from './CfoSchoolApprovalsPage.tsx';

type ApprovalWorkspace = 'schools' | 'queue';

interface CfoApprovalModulePageProps {
  onOpenConfigurations: () => void;
}

export function CfoApprovalModulePage({ onOpenConfigurations }: CfoApprovalModulePageProps) {
  const [workspace, setWorkspace] = useState<ApprovalWorkspace>('schools');

  return (
    <DashboardPageLayout
      eyebrow="Home / Executive"
      title="Approval"
      description="Review school submissions and executive requisition decisions."
      className="cfo-approval-module"
    >
      <div className="cfo-approval-tabs" role="tablist" aria-label="Approval workspace">
        <button
          type="button"
          role="tab"
          aria-selected={workspace === 'schools'}
          aria-current={workspace === 'schools' ? 'page' : undefined}
          className="cfo-approval-tab"
          onClick={() => setWorkspace('schools')}
        >
          School approvals
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={workspace === 'queue'}
          aria-current={workspace === 'queue' ? 'page' : undefined}
          className="cfo-approval-tab"
          onClick={() => setWorkspace('queue')}
        >
          Approval queue
        </button>
      </div>

      {workspace === 'schools' ? (
        <CfoSchoolApprovalsPage
          showHeader={false}
          onOpenSchools={() => setWorkspace('schools')}
          onOpenConfigurations={onOpenConfigurations}
        />
      ) : (
        <CfoApprovalQueuePage showHeader={false} />
      )}
    </DashboardPageLayout>
  );
}
