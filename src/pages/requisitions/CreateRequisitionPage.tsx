import { useState } from 'react';
import { CreateRequisitionForm } from '../../components/requisitions/CreateRequisitionModal.tsx';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import { PurchaseRequestsHeader } from '../../components/department-head/PurchaseRequestsHeader.tsx';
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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const content = (
    <div className="create-requisition-page mx-auto flex h-full min-h-0 w-full max-w-[1500px] min-w-0 flex-col">
      <CreateRequisitionForm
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
      <div className={`purchase-screen department-head-screen ${dark ? 'theme-dark' : 'theme-light'}`}>
        <DepartmentHeadSidebar
          activePage="requests"
          dark={dark}
          approvalCount={0}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          toggleTheme={toggleTheme ?? (() => {})}
          onNavigate={(page: DepartmentHeadNavPage) => {
            setMobileNavOpen(false);
            onDepartmentNavigate?.(page);
          }}
        />
        <div className="purchase-content">
          <PurchaseRequestsHeader
            onOpenMenu={() => setMobileNavOpen((open) => !open)}
            onNotice={() => {}}
            onOpenProfile={() => {}}
            searchValue=""
            onSearch={() => {}}
          />
          <main className="purchase-main department-head-requests">{content}</main>
        </div>
      </div>
    );
  }

  return (
    content
  );
}
