import { request } from '../client.ts';

export interface ClarificationMessage {
  id: number;
  author: number | null;
  author_name: string;
  body: string;
  created_at: string;
}

export interface Clarification extends ClarificationMessage {
  team: string;
  team_name: string;
  replies: ClarificationMessage[];
  requisition: number;
  requisition_title: string;
  items: { id: number; name: string; quantity: number; unit: string; specification: string }[];
}

const post = (body: Record<string, string>) => ({ method: 'POST', body: JSON.stringify(body) });

export const clarificationsApi = {
  /** The requester's own questions about one request. */
  list: (requisitionId: number, signal?: AbortSignal) =>
    request<Clarification[]>(`/api/requisitions/${requisitionId}/clarifications/`, { signal }),
  ask: (requisitionId: number, team: string, message: string) =>
    request<Clarification>(`/api/requisitions/${requisitionId}/clarifications/`, post({ team, message })),
  get: (id: number, signal?: AbortSignal) =>
    request<Clarification>(`/api/requisitions/clarifications/${id}/`, { signal }),
  reply: (id: number, message: string) =>
    request<Clarification>(`/api/requisitions/clarifications/${id}/`, post({ message })),
};
