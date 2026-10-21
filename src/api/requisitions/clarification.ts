import { request } from '../client.ts';

export interface ClarificationPayload {
  requisition?: number | null;
  recipient: string;
  message: string;
}

export const clarificationsApi = {
  send: (payload: ClarificationPayload) =>
    request<{ id: number }>('/api/clarifications/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};