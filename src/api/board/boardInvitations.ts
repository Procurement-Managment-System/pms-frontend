import { request } from '../client.ts';
import type { BoardClarification } from './board.ts';
import type { CurrentSessionUser } from '../../access/CurrentSessionContext.ts';

/** Status of one Board invitation. EXPIRED is worked out by the backend from the expiry time. */
export type BoardInvitationStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';

export interface BoardInvitation {
  id: number;
  full_name: string;
  email: string;
  status: BoardInvitationStatus;
  invited_by: string;
  invited_at: string;
  last_sent_at: string | null;
  expires_at: string;
  decision_due: string | null;
  delivery_status: 'SENT' | 'FAILED';
  last_error: string;
  accepted_at: string | null;
  revoked_at: string | null;
  vote_recorded?: boolean;
}

export interface BoardRequestSummary {
  id: number;
  reference: string;
  title: string;
  department: string | null;
  school: string | null;
  /** Decimal string, e.g. "48200000.00". */
  total: string | null;
  required_date: string | null;
  is_emergency: boolean;
}

/** What the CFO's Board review panel shows for one request. */
export interface BoardReviewOverview {
  requisition: BoardRequestSummary;
  clarifications?: BoardClarification[];
  decision_due?: string | null;
  ballot?: { assigned_count: number; votes_cast: number; required_majority: number; closed: boolean; outcome: string };
  /** Whether the request is escalated to the Board, so invitations are allowed. */
  eligible: boolean;
  reasons: string[];
  at_board_stage: boolean;
  board_stage: string | null;
  members: { id: number; name: string; email: string; role: string; has_signed_in: boolean; vote_recorded?: boolean; assigned?: boolean }[];
  invitations: BoardInvitation[];
  decisions: { decision: string; comment: string; reviewer: string; stage: string | null; at: string }[];
  /** Only after asking for a new link. */
  link?: string;
}

export interface BoardInviteInput {
  invitees: { full_name: string; email: string }[];
  expires_in_days: number;
  decision_due: string | null;
  message: string;
}

/** What someone sees when they open their invitation link (no sign-in needed). */
export interface PublicBoardInvitation {
  status: BoardInvitationStatus;
  full_name: string;
  email: string;
  invited_by: string;
  invited_at: string;
  expires_at: string;
  decision_due: string | null;
  account_exists: boolean;
  request: BoardRequestSummary;
}

export interface MyBoardInvitations {
  invited_only: boolean;
  invitations: {
    id: number;
    invited_by: string;
    decision_due: string | null;
    accepted_at: string | null;
    request: { id: number; reference: string; title: string };
  }[];
}

const base = (requestId: number) => `/api/evaluations/board/requisitions/${requestId}/invitations/`;

export const boardInvitationsApi = {
  deadline: (requestId: number, decision_due: string) => request<BoardReviewOverview>(
    `/api/evaluations/board/requisitions/${requestId}/deadline/`, { method: 'POST', body: JSON.stringify({ decision_due }) }),
  remind: (requestId: number, memberId: number) => request<BoardReviewOverview>(
    `/api/evaluations/board/requisitions/${requestId}/remind/${memberId}/`, { method: 'POST' }),
  respond: (requestId: number, questionId: number, response: string) => request<BoardReviewOverview>(
    `/api/evaluations/board/requisitions/${requestId}/clarifications/${questionId}/respond/`,
    { method: 'POST', body: JSON.stringify({ response }) }),

  /** CFO only. */
  overview: (requestId: number, signal?: AbortSignal) =>
    request<BoardReviewOverview>(base(requestId), { signal }),

  /** CFO only: emails each person a single-use link. */
  invite: (requestId: number, input: BoardInviteInput) =>
    request<BoardReviewOverview>(base(requestId), { method: 'POST', body: JSON.stringify(input) }),

  /** CFO only. "link" replaces the link (the old one stops working) and returns it. */
  act: (requestId: number, invitationId: number, action: 'resend' | 'revoke' | 'link') =>
    request<BoardReviewOverview>(`${base(requestId)}${invitationId}/${action}/`, { method: 'POST' }),

  /** The requests the signed-in person was invited to. */
  mine: (signal?: AbortSignal) =>
    request<MyBoardInvitations>('/api/evaluations/board/my-invitations/', { signal }),

  /** Public: opened from the emailed link. */
  open: (token: string, signal?: AbortSignal) =>
    request<PublicBoardInvitation>(
      `/api/evaluations/board-invitations/${encodeURIComponent(token)}/`,
      { signal },
      true,
    ),

  /** Public link, but sent with cookies: sets up the account (or confirms an earlier one) and signs in. */
  accept: (
    token: string,
    input: {
      full_name: string;
      phone: string;
      password: string;
      password_confirm: string;
      confidentiality: boolean;
    },
  ) =>
    request<{ authenticated: boolean; user: CurrentSessionUser | null; request_id: number }>(
      `/api/evaluations/board-invitations/${encodeURIComponent(token)}/`,
      // Sent with cookies so the new session is kept in the browser.
      { method: 'POST', body: JSON.stringify(input) },
    ),
};
