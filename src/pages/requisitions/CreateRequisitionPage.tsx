import { CreateRequisitionForm } from '../../components/requisitions/CreateRequisitionModal.tsx';
import { DepartmentHeadFrame } from '../../components/layout/DepartmentHeadFrame.tsx';
import type { DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import type { RequisitionPayload } from '../../types';
import type { SavedRequisition } from '../../api/requisitions/RequisitionService.ts';

interface CreateRequisitionPageProps {
  dark?: boolean;
  draftId?: number;
  onCancel: () => void;
  onSubmitted?: (requestId?: number) => void;
  onDraftSaved?: (draftId: number, status: SavedRequisition['status']) => Promise<void> | void;
  onRequestClarification?: (
    data: Pick<RequisitionPayload, 'title' | 'clarificationRecipient' | 'clarificationMessage'>,
  ) => void;
  departmentHeadLayout?: boolean;
  onDepartmentNavigate?: (page: DepartmentHeadNavPage) => void;
  toggleTheme?: () => void;
}

export function CreateRequisitionPage({
  dark = false,
  draftId,
  onCancel,
  onSubmitted,
  onDraftSaved,
  onRequestClarification,
  departmentHeadLayout = false,
  onDepartmentNavigate,
  toggleTheme,
}: CreateRequisitionPageProps) {
  const content = (
    <div className="create-requisition-page mx-auto flex h-full min-h-0 w-full max-w-[1500px] min-w-0 flex-col">
      <CreateRequisitionForm
        ownerScoped={departmentHeadLayout}
        dark={dark}
        draftId={draftId}
        onCancel={onCancel}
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
        mainClassName="purchase-main department-head-requests"
      >
        {content}
      </DepartmentHeadFrame>
    );
  }

  return (
    content
  );
}
