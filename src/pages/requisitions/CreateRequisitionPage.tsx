import { CreateRequisitionForm } from '../../components/requisitions/CreateRequisitionModal.tsx';
import { DepartmentHeadFrame } from '../../components/layout/DepartmentHeadFrame.tsx';
import type { DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import type { RequisitionPayload } from '../../types';
import type { SavedRequisition } from '../../api/requisitions/RequisitionService.ts';

interface CreateRequisitionPageProps {
  dark?: boolean;
  draftId?: number;
  startAtReview?: boolean;
  onCancel: () => void;
  onBackToRequests?: () => void;
  confirmationBackLabel?: string;
  onSubmitted?: (requestId?: number) => void;
  onDraftSaved?: (draftId: number, status: SavedRequisition['status']) => Promise<void> | void;
  onRequestClarification?: (
    data: Pick<RequisitionPayload, 'title' | 'clarificationRecipient' | 'clarificationMessage'>,
  ) => void;
  departmentHeadLayout?: boolean;
  ownerScoped?: boolean;
  onDepartmentNavigate?: (page: DepartmentHeadNavPage) => void;
  toggleTheme?: () => void;
}

export function CreateRequisitionPage({
  dark = false,
  draftId,
  startAtReview,
  onCancel,
  onBackToRequests,
  confirmationBackLabel,
  onSubmitted,
  onDraftSaved,
  onRequestClarification,
  departmentHeadLayout = false,
  ownerScoped = false,
  onDepartmentNavigate,
  toggleTheme,
}: CreateRequisitionPageProps) {
  const content = (
    <div className="create-requisition-page">
      <CreateRequisitionForm
        ownerScoped={departmentHeadLayout || ownerScoped}
        dark={dark}
        draftId={draftId}
        startAtReview={startAtReview}
        onCancel={onCancel}
        onBackToRequests={onBackToRequests}
        confirmationBackLabel={confirmationBackLabel}
        onSubmitted={onSubmitted}
        onDraftSaved={onDraftSaved}
        onRequestClarification={onRequestClarification}
      />
    </div>
  );

  if (departmentHeadLayout) {
    return (
      <DepartmentHeadFrame
        dark={dark}
        toggleTheme={toggleTheme ?? (() => {})}
        activePage="requests"
        activeRequestItem="create"
        approvalCount={0}
        // Requests leaves the form for the list, so it is not treated as the current page.
        onNavigate={(page) => onDepartmentNavigate?.(page)}
        mainClassName="purchase-main department-head-requests create-requisition-workspace"
      >
        {content}
      </DepartmentHeadFrame>
    );
  }

  return content;
}
