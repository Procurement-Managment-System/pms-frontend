import { DepartmentHeadApprovalsPage } from '../DepartmentHeadApprovalsPage.tsx';
import type { ApprovalQueueLabels } from '../../utils/approvalQueue.ts';
import { BoardInvitationBanner } from './BoardInvitationBanner.tsx';
import './boardApprovals.css';
import {
  BOARD_RETURN_UNAVAILABLE,
  boardApprovalSource,
  boardExceptionSource,
} from './boardApprovalSources.ts';

const boardLabels: ApprovalQueueLabels = {
  breadcrumb: 'Board / Approvals',
  title: 'Board approvals',
  description:
    'Procurement items awaiting a Board decision. Review the full package before approving or rejecting.',
  footerTitle: 'GreenHill PMS · Board Approvals',
  footerNote: 'Only items at a Board or Committee approval stage appear here.',
};

const exceptionLabels: ApprovalQueueLabels = {
  breadcrumb: 'Board / Exceptional approvals',
  title: 'Exceptional approvals',
  description:
    'Board items on an exception route, flagged as emergencies, or over the available budget.',
  footerTitle: 'GreenHill PMS · Board Exceptional Approvals',
  footerNote: 'Exceptions follow the configured governance route before reaching the Board.',
};

export function BoardApprovalsPage({
  onReviewRequest,
  exceptionsOnly = false,
  dark = false,
}: {
  onReviewRequest: (requestId: number) => void;
  exceptionsOnly?: boolean;
  /** Dark mode: uses the approval screen's existing dark version. */
  dark?: boolean;
}) {
  return (
    <DepartmentHeadApprovalsPage
      key={exceptionsOnly ? 'board-exceptions' : 'board-approvals'}
      onReviewRequest={onReviewRequest}
      source={exceptionsOnly ? boardExceptionSource : boardApprovalSource}
      labels={exceptionsOnly ? exceptionLabels : boardLabels}
      showDecisionHistoryTable={false}
      returnUnavailableHint={BOARD_RETURN_UNAVAILABLE}
      renderFrame={(content) => (
        <div className={`approvals-workspace board-approvals${dark ? ' theme-dark' : ''}`}>
          <div className="approval-main">
            <BoardInvitationBanner onReviewRequest={onReviewRequest} />
            {content}
          </div>
        </div>
      )}
    />
  );
}
