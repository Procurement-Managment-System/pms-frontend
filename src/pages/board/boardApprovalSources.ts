import { boardDecisions, isBoardException, loadBoardQueue } from '../../api/board/board.ts';
import type { ApprovalQueueSource } from '../../utils/approvalQueue.ts';

/** The Board has no return endpoint yet; the Department Head or Budget Holder returns requests. */
export const BOARD_RETURN_UNAVAILABLE =
  'Return for clarification is not available to the Board yet';

const boardUnsupportedReturn = () => Promise.reject(new Error(BOARD_RETURN_UNAVAILABLE));

/** Items whose current approval stage is a Board/Committee stage. Searching filters locally. */
export const boardApprovalSource: ApprovalQueueSource = {
  list: (_search, signal) => loadBoardQueue(signal),
  searchOnServer: false,
  approve: boardDecisions.approve,
  reject: boardDecisions.reject,
  returnForRevision: boardUnsupportedReturn,
};

/** The Board queue narrowed to exceptional approvals (exception route, emergency, over budget). */
export const boardExceptionSource: ApprovalQueueSource = {
  ...boardApprovalSource,
  list: async (_search, signal) => (await loadBoardQueue(signal)).filter(isBoardException),
};
