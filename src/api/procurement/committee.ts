import { ApiError, request, requestWithoutAuth } from '../client.ts';

/*
 * Evaluation committee API.
 *
 * The backend answers its own refusals with a machine-readable `code`. A reply without one (a bare
 * 404 from a server that is starting up or redeploying, or a 502-504 while it wakes) is treated as a
 * temporary problem: the screens show `committeeUnavailableMessage` with a way to try again.
 */

export type CommitteeSection = 'technical' | 'commercial';
export type CommitteeDecision = 'award' | 'reject' | 'rebid';
export type CommitteeAssignmentStatus = 'INVITED' | 'OPENED' | 'IN_PROGRESS' | 'SUBMITTED' | 'RECUSED' | 'REVOKED' | 'EXPIRED';
export type CommitteeStatus = 'NOT_STARTED' | 'SETUP' | 'IN_PROGRESS' | 'COMPLETE' | 'RECOMMENDED';

export interface CommitteeCriterion {
  id: number;
  section: CommitteeSection;
  name: string;
  /** Share of its section, in percent; each section's criteria add up to 100. */
  weight: string;
  guidance: string;
}

export interface CommitteeScore {
  quote: number;
  criterion: number;
  /** 0 to 100. */
  score: string;
  comment: string;
}

export interface CommitteeDeclaration {
  status: 'none' | 'recused';
  details: string;
  /** Null until the member has declared; the server always sends the object. */
  declared_at: string | null;
}

export interface CommitteeMemberRecommendation {
  decision: CommitteeDecision;
  /** The quote recommended for award; null unless the decision is award. */
  quote: number | null;
  justification: string;
}

export interface CommitteeAssignment {
  id: number;
  member_name: string;
  member_email: string;
  status: CommitteeAssignmentStatus;
  invited_at: string;
  last_sent_at: string | null;
  link_expires_at: string;
  delivery_status: 'SENT' | 'FAILED';
  declaration: CommitteeDeclaration | null;
  submitted_at: string | null;
  recommendation: CommitteeMemberRecommendation | null;
  /** The member's scores; filled once the member has submitted. */
  scores: CommitteeScore[];
}

export interface CommitteeConsolidatedRow {
  quote: number;
  supplier_name: string;
  amount: string;
  currency: string;
  /** Averages across members who submitted, each 0 to 100. */
  technical_score: string;
  commercial_score: string;
  weighted_total: string;
  rank: number;
  evaluator_count: number;
  award_votes: number;
}

export interface CommitteeRecommendation {
  id: number;
  /** The BidEvaluation created for the award step. */
  bid_evaluation: number;
  decision: CommitteeDecision;
  quote: number | null;
  justification: string;
  recorded_at: string;
  recorded_by_name: string;
}

export interface CommitteeOverview {
  available_members?: Array<{ full_name: string; email: string }>;
  /** The RFQ or tender, as the server sends it (an object, not just its id). */
  solicitation: { id: number; reference: string; title: string; kind: string; closing_at: string };
  status: CommitteeStatus;
  /** Section weights in percent; they add up to 100. */
  technical_weight: string;
  commercial_weight: string;
  criteria: CommitteeCriterion[];
  /** True once any member has opened their link: criteria can no longer change. */
  criteria_locked: boolean;
  deadline: string | null;
  /** Fewest members whose submissions count before a recommendation can be recorded. */
  minimum_members: number;
  assignments: CommitteeAssignment[];
  consolidated: CommitteeConsolidatedRow[];
  recommendation: CommitteeRecommendation | null;
}

export interface CommitteeCriteriaPayload {
  technical_weight: string;
  commercial_weight: string;
  deadline: string | null;
  criteria: Array<Pick<CommitteeCriterion, 'section' | 'name' | 'weight' | 'guidance'>>;
}

export interface CommitteeQuote {
  id: number;
  reference: string;
  supplier_name: string;
  amount: string;
  currency: string;
  response: string;
  submitted_at: string;
  valid_until: string | null;
  delivery_days: number | null;
  delivery_date: string | null;
  delivery_terms: string;
  payment_terms: string;
  /** `description` is the item's name, when the server sends it. */
  lines: Array<{ line_key: string; quantity: number; unit_price: string; line_total: string; description?: string }>;
}

export interface CommitteeDeliveryRequirement {
  id: number;
  title: string;
  required_date?: string | null;
}

export interface CommitteeMemberAssignment {
  id: number;
  status: CommitteeAssignmentStatus;
  member_name: string;
  link_expires_at: string;
  deadline: string | null;
  solicitation: { reference: string; title: string; kind: string; closing_at: string; instructions: string };
  requisition: CommitteeDeliveryRequirement;
  delivery_requirements?: CommitteeDeliveryRequirement[];
  technical_weight: string;
  commercial_weight: string;
  criteria: CommitteeCriterion[];
  declaration: CommitteeDeclaration | null;
  /**
   * Supplier identities shown before the declaration. Prices and terms stay in quotes.
   */
  bidders?: Array<{ id?: number; name: string }>;
  /** Empty until the member declares no conflict. */
  quotes: CommitteeQuote[];
  scores: CommitteeScore[];
  recommendation: CommitteeMemberRecommendation | null;
  submitted_at: string | null;
}

export const committeeUnavailableTitle = 'The committee could not be loaded';
export const committeeUnavailableMessage =
  'The server didn’t answer as expected. It may be starting up or restarting. Try again in a moment.';

/** True when the server did not answer properly (a 404 without a `code`, or 502-504), as opposed to a real refusal. */
export function isCommitteeUnavailable(reason: unknown) {
  if (!(reason instanceof ApiError) || reason.status === undefined) return false;
  if (reason.status >= 502 && reason.status <= 504) return true;
  if (reason.status !== 404) return false;
  const body = reason.body;
  return !(body && typeof body === 'object' && 'code' in body);
}

/** The machine-readable `code` the committee endpoints send with a refusal, if any. */
export function committeeErrorCode(reason: unknown): string | null {
  if (!(reason instanceof ApiError)) return null;
  const body = reason.body;
  return body && typeof body === 'object' && 'code' in body && typeof body.code === 'string' ? body.code : null;
}

const base = (solicitationId: number) => `/api/requisitions/solicitations/${solicitationId}/committee/`;
const json = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

/** Procurement officer's side, signed in. */
export const committeeApi = {
  get: (solicitationId: number, signal?: AbortSignal) =>
    request<CommitteeOverview>(base(solicitationId), { signal }),
  saveCriteria: (solicitationId: number, payload: CommitteeCriteriaPayload) =>
    request<CommitteeOverview>(`${base(solicitationId)}criteria/`, json('PUT', payload)),
  invite: (solicitationId: number, member: { full_name: string; email: string }) =>
    request<CommitteeOverview>(`${base(solicitationId)}assignments/`, json('POST', member)),
  resend: (solicitationId: number, assignmentId: number) =>
    request<CommitteeOverview>(`${base(solicitationId)}assignments/${assignmentId}/resend/`, json('POST')),
  revoke: (solicitationId: number, assignmentId: number) =>
    request<CommitteeOverview>(`${base(solicitationId)}assignments/${assignmentId}/revoke/`, json('POST')),
  recordRecommendation: (solicitationId: number, payload: CommitteeMemberRecommendation) =>
    request<CommitteeOverview>(`${base(solicitationId)}recommendation/`, json('POST', payload)),
};

const memberBase = (token: string) => `/api/evaluations/committee/${encodeURIComponent(token)}/`;

/** Committee member's side, through the emailed link, without an account. */
export const committeeMemberApi = {
  get: (token: string, signal?: AbortSignal) =>
    requestWithoutAuth<CommitteeMemberAssignment>(memberBase(token), { signal }),
  declare: (token: string, declaration: { status: 'none' | 'recused'; details: string }) =>
    requestWithoutAuth<CommitteeMemberAssignment>(`${memberBase(token)}declaration/`, json('POST', declaration)),
  saveScores: (token: string, scores: Array<Pick<CommitteeScore, 'quote' | 'criterion' | 'score' | 'comment'>>) =>
    requestWithoutAuth<CommitteeMemberAssignment>(`${memberBase(token)}scores/`, json('PUT', { scores })),
  submit: (token: string, recommendation: CommitteeMemberRecommendation) =>
    requestWithoutAuth<CommitteeMemberAssignment>(`${memberBase(token)}submit/`, json('POST', { recommendation })),
};
