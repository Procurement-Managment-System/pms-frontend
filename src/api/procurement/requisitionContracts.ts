import { request } from '../client.ts';
import type { ContractMilestone, ContractRecord } from '../contracts.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

/** One payment milestone. Each is paid after the requester confirms the service was delivered. */
export type ContractMilestoneInput = { title: string; due_date: string; amount: string; obligation?: string };

/**
 * What the backend's generate endpoint accepts. It works out the supplier, value and service
 * lines itself from the requisition's award or single-source decision.
 */
export type RequisitionContractPayload = {
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  obligations: string;
  /** The staff member chosen to manage the contract. */
  contract_officer?: number;
  /** The signed agreement, stored as the contract's “Original agreement” document. */
  file: File;
};

export type RequisitionContractRecord = ContractRecord & {
  requisition?: number | null;
  service_lines?: unknown[];
};

/** See docs/contract-from-requisition-api-contract.md. */
export const requisitionContractsApi = {
  /** Contracts linked to a requisition. The register itself lists every contract. */
  list: async (signal?: AbortSignal) =>
    (await listRecords<RequisitionContractRecord>('/api/contracts/', signal)).filter((contract) => contract.requisition != null),
  generate: (requisitionId: number, payload: RequisitionContractPayload) => {
    const body = new FormData();
    body.set('title', payload.title);
    body.set('description', payload.description);
    body.set('start_date', payload.start_date);
    body.set('end_date', payload.end_date);
    body.set('obligations', payload.obligations);
    if (payload.contract_officer) body.set('contract_officer', String(payload.contract_officer));
    body.set('file', payload.file);
    return request<RequisitionContractRecord>(`/api/contracts/generate/${requisitionId}/`, { method: 'POST', body });
  },
  addMilestone: (contractId: number, milestone: ContractMilestoneInput) =>
    request<ContractMilestone>(`/api/contracts/${contractId}/milestones/`, {
      method: 'POST',
      body: JSON.stringify(milestone),
    }),
};
