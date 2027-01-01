import { request } from './client.ts';

import type { WorkActivityEvent } from './requisitions/requisitions.ts';

export type ContractRecord = {
  work_activity?: WorkActivityEvent[];
  pending_changes?: number;
  pending_evidence?: number;
  milestones?: ContractMilestone[];
  id: number;
  /** The request this contract was prepared from, when there is one. */
  requisition?: number | null;
  reference: string;
  title: string;
  supplier: number;
  supplier_name: string;
  department: number | null;
  department_name: string | null;
  /** The person chosen to manage this contract, when procurement has chosen one. */
  contract_officer?: number | null;
  contract_officer_name?: string | null;
  /** When the supplier acknowledged the approved contract in the supplier portal. */
  supplier_acknowledged_at?: string | null;
  supplier_acknowledgement_note?: string;
  kind: string;
  value: string;
  currency: string;
  start_date: string;
  end_date: string;
  notice_days: number;
  description: string;
  obligations: string;
  status: string;
  display_status: string;
  added_by: string;
  created_at: string;
  updated_at: string;
  comments?: string;
};
export type ContractEvent = {
  id: number;
  action: string;
  reason: string;
  changes: Record<string, unknown>;
  actor_name: string;
  created_at: string;
};
export type ContractMilestone = {
  id: number;
  title: string;
  due_date: string;
  obligation: string;
  amount?: string | null;
  completed_at: string | null;
  completion_notes: string;
};
export type ContractDocument = {
  id: number;
  title: string;
  file: string;
  uploaded_at: string;
  added_by: string;
};
export type ContractEvidence = {
  id: number;
  /** The milestone this evidence covers. Required on contracts prepared from a request. */
  milestone?: number | null;
  title: string;
  description: string;
  delivered_on: string;
  file: string;
  status: string;
  reason: string;
  submitted_by_name: string;
  reviewed_by_name: string;
  reviewed_at: string | null;
};
export type ContractChange = {
  id: number;
  kind: string;
  reason: string;
  proposed_end_date: string | null;
  proposed_value: string | null;
  status: string;
  decision_reason: string;
  added_by: string;
  created_at: string;
};
export type ContractDetail = ContractRecord & {
  events: ContractEvent[];
  milestones: ContractMilestone[];
  documents: ContractDocument[];
  evidence: ContractEvidence[];
  change_requests: ContractChange[];
};
export const contractsApi = {
  extract: (file: File, signal?: AbortSignal) => {
    const body = new FormData();
    body.set('file', file);
    return request<{
      file_name: string;
      fields: Partial<
        Record<
          | 'title'
          | 'kind'
          | 'supplier'
          | 'department'
          | 'value'
          | 'notice_days'
          | 'start_date'
          | 'end_date'
          | 'description'
          | 'obligations',
          string | number
        >
      >;
      warnings: string[];
      text_preview: string;
    }>('/api/contracts/extract/', { method: 'POST', body, signal });
  },
  detail: (id: number, signal?: AbortSignal) =>
    request<ContractDetail>(`/api/contracts/${id}/`, { signal }),
  create: (body: Record<string, unknown> | FormData) =>
    request<ContractRecord>('/api/contracts/', {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  edit: (id: number, body: Record<string, unknown>) =>
    request<ContractRecord>(`/api/contracts/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  action: (id: number, body: Record<string, unknown>) =>
    request(`/api/contracts/${id}/actions/`, { method: 'POST', body: JSON.stringify(body) }),
  add: (id: number, resource: string, body: FormData | Record<string, unknown>) =>
    request(`/api/contracts/${id}/${resource}/`, {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  editMilestone: (id: number, item: number, body: Record<string, unknown>) =>
    request<ContractMilestone>(`/api/contracts/${id}/milestones/${item}/`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  removeMilestone: (id: number, item: number) =>
    request(`/api/contracts/${id}/milestones/${item}/`, { method: 'DELETE' }),
  review: (id: number, resource: string, item: number, body: Record<string, unknown>) =>
    request(`/api/contracts/${id}/${resource}/${item}/actions/`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  comment: (id: number, comment: string) =>
    request<ContractEvent>(`/api/contracts/${id}/comments/`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    }),
};
